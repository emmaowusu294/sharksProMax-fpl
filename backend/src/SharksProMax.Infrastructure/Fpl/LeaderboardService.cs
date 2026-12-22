using Microsoft.Extensions.Logging;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Application.Scoring;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Fpl;

// Collects the FPL data for a gameweek, scores everyone with SharksScoring,
// and puts them in order.
public class LeaderboardService : ILeaderboardService
{
    // Be polite to FPL: work on 4 managers at a time, not all 31 at once.
    private const int ManagersAtATime = 4;

    private readonly FplApi _fplApi;
    private readonly FplCache _cache;
    private readonly ILogger<LeaderboardService> _logger;

    public LeaderboardService(
        FplApi fplApi,
        FplCache cache,
        ILogger<LeaderboardService> logger)
    {
        _fplApi = fplApi;
        _cache = cache;
        _logger = logger;
    }

    public async Task<GameweekLeaderboardDto> GetCurrentAsync(
        CancellationToken cancellationToken = default)
    {
        var bootstrap = await _fplApi.GetBootstrapAsync(cancellationToken);

        var current = bootstrap.Events.FirstOrDefault(e => e.IsCurrent)
            ?? throw new InvalidOperationException(
                "FPL did not say which gameweek is active.");

        return await GetForGameweekAsync(current.Id, cancellationToken);
    }

    public async Task<GameweekLeaderboardDto> GetForGameweekAsync(
        int gameweek,
        CancellationToken cancellationToken = default)
    {
        var bootstrap = await _fplApi.GetBootstrapAsync(cancellationToken);

        // data_checked is how FPL says "these scores are final".
        var isFinal = bootstrap.Events
            .Any(e => e.Id == gameweek && e.DataChecked);

        var lastFinalGameweek = bootstrap.Events
            .Where(e => e.DataChecked)
            .Select(e => e.Id)
            .DefaultIfEmpty(0)
            .Max();

        return await _cache.GetAsync(
            $"leaderboard-{gameweek}-{isFinal}",
            () => BuildAsync(gameweek, isFinal, lastFinalGameweek),
            GetCacheTime,
            cancellationToken);
    }

    private async Task<GameweekLeaderboardDto> BuildAsync(
        int gameweek,
        bool isFinal,
        int lastFinalGameweek)
    {
        var league = await _fplApi.GetLeagueAsync();
        var entries = new LeaderboardEntryDto[league.Count];

        await Parallel.ForEachAsync(
            Enumerable.Range(0, league.Count),
            new ParallelOptions { MaxDegreeOfParallelism = ManagersAtATime },
            async (index, _) =>
            {
                entries[index] = await ScoreManagerAsync(
                    league[index], gameweek, isFinal, lastFinalGameweek);
            });

        // If we got nothing for anyone, FPL is down. An error is more honest
        // than a table full of blanks.
        if (entries.Length > 0 && entries.All(entry => entry.FplPoints is null))
        {
            throw new FplUnavailableException($"gameweek {gameweek} scores");
        }

        var everyonesPoints = entries.Select(entry => entry.SharksPoints).ToList();

        foreach (var entry in entries)
        {
            entry.Rank = SharksScoring.GetRank(entry.SharksPoints, everyonesPoints);
        }

        return new GameweekLeaderboardDto
        {
            GameweekId = gameweek,
            LastUpdated = DateTimeOffset.UtcNow,
            IsProvisional = entries.Any(entry => entry.IsProvisional),

            // Best score first. People without a score go last.
            // The name only decides the order on screen, never the rank.
            Entries = entries
                .OrderBy(entry => entry.Rank ?? int.MaxValue)
                .ThenBy(entry => entry.ManagerName)
                .ToList()
        };
    }

    private async Task<LeaderboardEntryDto> ScoreManagerAsync(
        FplLeagueStanding manager,
        int gameweek,
        bool isFinal,
        int lastFinalGameweek)
    {
        FplManagerGameweekHistory? week = null;
        string? chip = null;
        List<PickedPlayer>? picks = null;

        try
        {
            var history = await _fplApi.GetHistoryAsync(
                manager.EntryId, lastFinalGameweek);

            week = history.Current.FirstOrDefault(w => w.Event == gameweek);
            chip = history.Chips.FirstOrDefault(c => c.Event == gameweek)?.Name;

            // Picks cost an extra call, so only fetch them when we need them.
            if (SharksScoring.NeedsPicks(chip))
            {
                picks = await GetPicksAsync(manager.EntryId, gameweek, isFinal);
            }
        }
        catch (FplUnavailableException exception)
        {
            // One failed manager must not break the whole table.
            // What we could not load stays null, and the score is provisional.
            _logger.LogWarning(
                exception,
                "Missing FPL data for entry {EntryId}",
                manager.EntryId);
        }

        var score = SharksScoring.Calculate(
            week?.Points,
            week?.EventTransfersCost,
            chip,
            picks,
            isFinal);

        return new LeaderboardEntryDto
        {
            EntryId = manager.EntryId,
            ManagerName = manager.PlayerName,
            TeamName = manager.EntryName,
            ChipUsed = chip,
            FplPoints = score.FplPoints,
            TransferCost = score.TransferCost,
            TripleCaptainExtra = score.TripleCaptainExtra,
            BenchBoostPoints = score.BenchBoostPoints,
            SharksPoints = score.SharksPoints,
            IsProvisional = score.IsProvisional
        };
    }

    private async Task<List<PickedPlayer>> GetPicksAsync(
        int entryId,
        int gameweek,
        bool isFinal)
    {
        var response = await _fplApi.GetPicksAsync(entryId, gameweek, isFinal);
        var points = await _fplApi.GetPlayerPointsAsync(gameweek, isFinal);

        return response.Picks
            .Select(pick => new PickedPlayer(
                pick.Position,
                pick.Multiplier,
                points.TryGetValue(pick.PlayerId, out var p) ? p : null))
            .ToList();
    }

    private static TimeSpan GetCacheTime(GameweekLeaderboardDto leaderboard)
    {
        // Something is missing, so try again soon.
        if (leaderboard.Entries.Any(entry => entry.SharksPoints is null))
        {
            return TimeSpan.FromMinutes(1);
        }

        return leaderboard.IsProvisional
            ? TimeSpan.FromMinutes(5)
            : TimeSpan.FromMinutes(30);
    }
}

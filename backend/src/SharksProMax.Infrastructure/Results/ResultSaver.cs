using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Results;

// How many results a finished gameweek has, and how many are still missing.
public record SavedGameweek(int GameweekId, int Saved, int Missing);

// Saves final scores in our database.
public class ResultSaver
{
    // The automatic save and the admin button could run at the same moment.
    // This lets only one of them work at a time.
    private static readonly SemaphoreSlim OneAtATime = new(1);

    private readonly AppDbContext _database;
    private readonly FplScoreReader _reader;
    private readonly FplApi _fplApi;
    private readonly TimeProvider _clock;

    public ResultSaver(
        AppDbContext database,
        FplScoreReader reader,
        FplApi fplApi,
        TimeProvider clock)
    {
        _database = database;
        _reader = reader;
        _fplApi = fplApi;
        _clock = clock;
    }

    // Every gameweek that FPL marked final, and what we have saved for it.
    public async Task<List<SavedGameweek>> GetStatusAsync(
        CancellationToken cancellationToken)
    {
        var season = await _reader.GetSeasonAsync(cancellationToken);
        var status = new List<SavedGameweek>();

        foreach (var gameweek in season.FinalGameweeks.Order())
        {
            var (saved, missing) = await FindMissingAsync(
                season.Season, gameweek, cancellationToken);

            status.Add(new SavedGameweek(gameweek, saved, missing.Count));
        }

        return status;
    }

    // Saves whoever is missing. Results that are already saved never change,
    // so it is safe to run this again. Gives null if the gameweek is not final.
    public async Task<SavedGameweek?> SaveAsync(
        int gameweek,
        CancellationToken cancellationToken)
    {
        await OneAtATime.WaitAsync(cancellationToken);

        try
        {
            var season = await _reader.GetSeasonAsync(cancellationToken);

            if (!season.FinalGameweeks.Contains(gameweek))
            {
                return null;
            }

            var (saved, missing) = await FindMissingAsync(
                season.Season, gameweek, cancellationToken);

            if (missing.Count == 0)
            {
                return new SavedGameweek(gameweek, saved, 0);
            }

            await UpdateNamesAsync(missing, cancellationToken);

            var results = new ConcurrentBag<GameweekResult>();

            await Parallel.ForEachAsync(missing, cancellationToken, async (member, _) =>
            {
                var week = await _reader.ReadAsync(
                    member.FplEntryId, gameweek, season, needsCaptain: true);

                // Something is missing or not final, so leave this person
                // for the next try. We never save a guess.
                if (week.Score.IsProvisional || (week.Played && week.CaptainName is null))
                {
                    return;
                }

                results.Add(new GameweekResult
                {
                    Season = season.Season,
                    Gameweek = gameweek,
                    Month = season.GetMonth(gameweek),
                    ParticipantId = member.Id,
                    Played = week.Played,
                    FplPoints = week.Score.FplPoints!.Value,
                    TransferCost = week.Score.TransferCost!.Value,
                    TripleCaptainExtra = week.Score.TripleCaptainExtra!.Value,
                    BenchBoostPoints = week.Score.BenchBoostPoints!.Value,
                    SharksPoints = week.Score.SharksPoints!.Value,
                    ChipUsed = week.Chip,
                    CaptainName = week.CaptainName,
                    SavedAt = _clock.GetUtcNow()
                });
            });

            _database.GameweekResults.AddRange(results);
            await _database.SaveChangesAsync(cancellationToken);

            return new SavedGameweek(
                gameweek, saved + results.Count, missing.Count - results.Count);
        }
        finally
        {
            OneAtATime.Release();
        }
    }

    // Who should have a result for this gameweek but does not?
    private async Task<(int Saved, List<SharksParticipant> Missing)> FindMissingAsync(
        string season,
        int gameweek,
        CancellationToken cancellationToken)
    {
        var entrantIds = await _database.GameweekEntries
            .Where(entry => entry.Season == season
                && entry.Gameweek == gameweek
                && entry.RemovedAt == null)
            .Select(entry => entry.ParticipantId)
            .ToHashSetAsync(cancellationToken);

        // Approved members, plus anyone who was in that week and has left.
        var people = await _database.SharksParticipants
            .Where(member => member.Status == ParticipantStatus.Approved
                || entrantIds.Contains(member.Id))
            .ToListAsync(cancellationToken);

        var savedIds = await _database.GameweekResults
            .Where(result => result.Season == season && result.Gameweek == gameweek)
            .Select(result => result.ParticipantId)
            .ToHashSetAsync(cancellationToken);

        var needed = people
            .Where(member => member.HasJoinedBy(season, gameweek)
                || entrantIds.Contains(member.Id))
            .ToList();

        var missing = needed.Where(member => !savedIds.Contains(member.Id)).ToList();

        return (needed.Count - missing.Count, missing);
    }

    // People sometimes rename their team, so copy the newest names.
    private async Task UpdateNamesAsync(
        List<SharksParticipant> members,
        CancellationToken cancellationToken)
    {
        var league = (await _fplApi.GetLeagueAsync(cancellationToken))
            .ToDictionary(entry => entry.EntryId);

        foreach (var member in members)
        {
            if (league.TryGetValue(member.FplEntryId, out var entry))
            {
                member.Name = entry.PlayerName;
                member.TeamName = entry.EntryName;
            }
        }
    }
}

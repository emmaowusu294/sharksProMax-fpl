using Microsoft.Extensions.Logging;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Application.Scoring;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Live;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Infrastructure.Teams;

// The players of a team in one gameweek. Everything from FPL comes out of the
// same cache as the live stories, and the score comes from the table.
public class TeamService
{
    private const int FirstBenchPosition = 12;

    private readonly FplApi _fplApi;
    private readonly FplScoreReader _reader;
    private readonly LeaderboardService _leaderboards;
    private readonly LiveSettings _settings;
    private readonly TimeProvider _clock;
    private readonly ILogger<TeamService> _logger;

    public TeamService(
        FplApi fplApi,
        FplScoreReader reader,
        LeaderboardService leaderboards,
        LiveSettings settings,
        TimeProvider clock,
        ILogger<TeamService> logger)
    {
        _fplApi = fplApi;
        _reader = reader;
        _leaderboards = leaderboards;
        _settings = settings;
        _clock = clock;
        _logger = logger;
    }

    public bool IsOn => _settings.IsOn;

    // gameweek = null means the newest one. The answer is null when that
    // gameweek has no teams to show, or when a team is not one of ours.
    public async Task<TeamsDto?> GetAsync(
        IReadOnlyList<int> entryIds,
        int? gameweek,
        CancellationToken cancellationToken)
    {
        // The minute of the cache can run out while we work. Then the table and
        // the players come from different moments, so we try again.
        for (var attempt = 1; ; attempt++)
        {
            var season = await _reader.GetSeasonAsync(cancellationToken);
            var chosen = gameweek ?? season.LatestGameweek;

            // Teams stay secret until the deadline.
            if (chosen < 1 || chosen > season.LatestGameweek)
            {
                return null;
            }

            var isFinal = season.FinalGameweeks.Contains(chosen);
            var live = await _fplApi.GetLiveAsync(chosen, isFinal);
            var board = await _leaderboards.GetGameweekAsync(chosen, cancellationToken);

            var rows = entryIds
                .Select(id => board?.Entries.FirstOrDefault(entry => entry.EntryId == id))
                .OfType<LeaderboardEntryDto>()
                .ToList();

            if (rows.Count != entryIds.Count)
            {
                return null;
            }

            var picks = await Task.WhenAll(rows.Select(row => row.Note is null
                ? _fplApi.GetPicksAsync(row.EntryId, chosen, season)
                : Task.FromResult(new FplPicksResponse())));

            var isSameMoment = live == await _fplApi.GetLiveAsync(chosen, isFinal);

            if (isSameMoment || attempt == 3)
            {
                return await BuildAsync(season, chosen, isFinal, live, rows, picks);
            }
        }
    }

    private async Task<TeamsDto> BuildAsync(
        SeasonInfo season,
        int gameweek,
        bool isFinal,
        FplLiveResponse live,
        List<LeaderboardEntryDto> rows,
        FplPicksResponse[] picks)
    {
        var bootstrap = await _fplApi.GetBootstrapAsync();
        var fixtures = await _fplApi.GetFixturesAsync(gameweek);
        var players = new PlayerFinder(bootstrap, fixtures, live);

        return new TeamsDto
        {
            GameweekId = gameweek,
            LatestGameweekId = season.LatestGameweek,
            IsFinal = isFinal,
            UpdatedAt = live.FetchedAt,
            RefreshSeconds = isFinal ? null : GetRefreshSeconds(fixtures),
            NextGameweekId = season.NextGameweek,
            NextDeadline = season.NextGameweek is { } next ? season.Deadlines[next] : null,
            Teams = rows
                .Select((row, index) => MapTeam(row, picks[index], players, gameweek))
                .ToList()
        };
    }

    private TeamDto MapTeam(
        LeaderboardEntryDto row, FplPicksResponse response, PlayerFinder players, int gameweek)
    {
        var team = new TeamDto
        {
            EntryId = row.EntryId,
            TeamName = row.TeamName,
            ManagerName = row.ManagerName,
            SharksPoints = row.SharksPoints,
            Note = row.Note
        };

        if (response.Picks.Count == 0)
        {
            team.Note ??= "No team in this gameweek.";
            return team;
        }

        team.Chip = response.ActiveChip;
        team.TransferCost = response.History?.EventTransfersCost ?? 0;
        team.Subs = response.AutomaticSubs
            .Select(sub => new TeamSubDto { InId = sub.InId, OutId = sub.OutId })
            .ToList();
        team.Players = response.Picks
            .OrderBy(pick => pick.Position)
            .Select(pick => players.Map(pick, CountTimes(pick, response.ActiveChip)))
            .ToList();

        var sum = team.Players.Sum(player => player.Points * player.Times) - team.TransferCost;

        team.AddsUp = players.HasAll(response.Picks) && sum == team.SharksPoints;

        if (!team.AddsUp)
        {
            // The page shows the table score without the sum.
            _logger.LogWarning(
                "The pitch of entry {EntryId} in gameweek {Gameweek} gives {Sum}, but the table says {SharksPoints}",
                row.EntryId, gameweek, sum, team.SharksPoints);
        }

        return team;
    }

    // Our two rules: a Triple Captain counts twice, and the bench never counts.
    private static int CountTimes(FplPick pick, string? chip) =>
        chip == SharksScoring.BenchBoost && pick.Position >= FirstBenchPosition
            ? 0
            : Math.Min(pick.Multiplier, 2);

    // Every minute during a match, and also when one starts soon.
    private int GetRefreshSeconds(List<FplFixture> fixtures)
    {
        var untilChange = FixtureCacheTime.Get(fixtures, _clock.GetUtcNow());

        return (int)Math.Clamp(untilChange.TotalSeconds, 60, 300);
    }
}

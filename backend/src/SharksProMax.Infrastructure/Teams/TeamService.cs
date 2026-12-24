using Microsoft.Extensions.Logging;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Live;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Infrastructure.Teams;

// Teams is null when there is nothing to show. IsSwitchedOff means that we would
// have to ask FPL, and an admin turned live data off.
public record TeamsAnswer(TeamsDto? Teams, bool IsSwitchedOff = false);

// The players of a team in one gameweek. The score always comes from the table.
// A finished gameweek opens from our saved copy. Only what is not saved comes
// from FPL, out of the same cache as the live stories.
public class TeamService
{
    private readonly FplApi _fplApi;
    private readonly FplScoreReader _reader;
    private readonly LeaderboardService _leaderboards;
    private readonly SavedPitches _saved;
    private readonly LiveSettings _settings;
    private readonly TimeProvider _clock;
    private readonly ILogger<TeamService> _logger;

    public TeamService(
        FplApi fplApi,
        FplScoreReader reader,
        LeaderboardService leaderboards,
        SavedPitches saved,
        LiveSettings settings,
        TimeProvider clock,
        ILogger<TeamService> logger)
    {
        _fplApi = fplApi;
        _reader = reader;
        _leaderboards = leaderboards;
        _saved = saved;
        _settings = settings;
        _clock = clock;
        _logger = logger;
    }

    // gameweek = null means the newest one.
    public async Task<TeamsAnswer> GetAsync(
        IReadOnlyList<int> entryIds,
        int? gameweek,
        CancellationToken cancellationToken)
    {
        // The minute of the cache can run out while we work. Then the table and
        // the players come from different moments, so we try again.
        for (var attempt = 1; ; attempt++)
        {
            // Null when FPL is down.
            var season = await _reader.TryGetSeasonAsync(cancellationToken);
            var canAskFpl = season is not null && _settings.IsOn;
            var newestSaved = canAskFpl ? null : await _saved.GetNewestAsync(cancellationToken);

            // Without FPL, the newest one we saved is the newest we can show.
            var latest = canAskFpl ? season!.LatestGameweek
                : newestSaved is { } newest && (season is null || season.Season == newest.Season) ? newest.Gameweek
                : 0;
            var chosen = gameweek ?? latest;

            // Teams stay secret until the deadline.
            if (season is not null && (chosen < 1 || chosen > season.LatestGameweek))
            {
                return new TeamsAnswer(null, IsSwitchedOff: !_settings.IsOn && gameweek is null);
            }

            var isFinal = season?.FinalGameweeks.Contains(chosen) ?? true;
            var live = canAskFpl && !isFinal ? await _fplApi.GetLiveAsync(chosen, isFinal) : null;
            var rows = await GetRowsAsync(entryIds, chosen, cancellationToken);

            if (rows is null)
            {
                return new TeamsAnswer(null);
            }

            var withTeam = rows.Where(row => row.Note is null).Select(row => row.EntryId).ToList();
            var name = season?.Season ?? newestSaved?.Season ?? "";

            if (isFinal && await _saved.FindAsync(name, chosen, withTeam, cancellationToken) is { } saved)
            {
                var teams = rows.Select(row => saved.Teams.GetValueOrDefault(row.EntryId)).ToList();

                return new TeamsAnswer(Build(
                    season, chosen, latest, saved.SavedAt ?? _clock.GetUtcNow(), null, rows, teams, saved.Players));
            }

            if (!_settings.IsOn)
            {
                return new TeamsAnswer(null, IsSwitchedOff: true);
            }

            if (season is null)
            {
                throw new FplUnavailableException("the teams of this gameweek");
            }

            live ??= await _fplApi.GetLiveAsync(chosen, isFinal);

            var picks = await Task.WhenAll(rows.Select(row => row.Note is null
                ? _fplApi.GetPicksAsync(row.EntryId, chosen, season)
                : Task.FromResult(new FplPicksResponse())));

            var bootstrap = await _fplApi.GetBootstrapAsync(cancellationToken);
            var fixtures = await _fplApi.GetFixturesAsync(chosen, cancellationToken);

            if (attempt < 3 && live != await _fplApi.GetLiveAsync(chosen, isFinal))
            {
                continue;
            }

            return new TeamsAnswer(Build(
                season, chosen, latest, live.FetchedAt,
                isFinal ? null : GetRefreshSeconds(fixtures),
                rows, picks, new PlayerFinder(bootstrap, fixtures, live)));
        }
    }

    // Null when there is nothing to show. It has the same rules as GetAsync, so a
    // new team stays secret until the deadline.
    public async Task<OwnersDto?> GetOwnersAsync(int gameweek, CancellationToken cancellationToken)
    {
        var board = await _leaderboards.GetGameweekAsync(gameweek, cancellationToken);

        if (board is null)
        {
            return null;
        }

        var entryIds = board.Entries.Select(entry => entry.EntryId).ToList();
        var answer = await GetAsync(entryIds, gameweek, cancellationToken);
        var teams = answer.Teams?.Teams.Where(team => team.Players.Count > 0).ToList();

        return teams is null ? null : new OwnersDto
        {
            GameweekId = gameweek,
            TeamCount = teams.Count,
            Owners = teams
                .SelectMany(team => team.Players)
                .GroupBy(player => player.Id)
                .ToDictionary(group => group.Key, group => group.Count())
        };
    }

    // The rows of the table, in the order that was asked for. Null when one of
    // the teams is not ours, or when the gameweek has no table.
    private async Task<List<LeaderboardEntryDto>?> GetRowsAsync(
        IReadOnlyList<int> entryIds, int gameweek, CancellationToken cancellationToken)
    {
        var board = await _leaderboards.GetGameweekAsync(gameweek, cancellationToken);

        var rows = entryIds
            .Select(id => board?.Entries.FirstOrDefault(entry => entry.EntryId == id))
            .OfType<LeaderboardEntryDto>()
            .ToList();

        return rows.Count == entryIds.Count ? rows : null;
    }

    private TeamsDto Build(
        SeasonInfo? season,
        int gameweek,
        int latest,
        DateTimeOffset updatedAt,
        int? refreshSeconds,
        List<LeaderboardEntryDto> rows,
        IReadOnlyList<FplPicksResponse?> picks,
        IPlayerSource players) => new()
        {
            GameweekId = gameweek,
            LatestGameweekId = latest,
            IsFinal = refreshSeconds is null,
            UpdatedAt = updatedAt,
            RefreshSeconds = refreshSeconds,
            NextGameweekId = season?.NextGameweek,
            NextDeadline = season?.NextGameweek is { } next ? season.Deadlines[next] : null,
            Teams = rows
                .Select((row, index) => MapTeam(row, picks[index], players, gameweek))
                .ToList()
        };

    private TeamDto MapTeam(
        LeaderboardEntryDto row, FplPicksResponse? response, IPlayerSource players, int gameweek)
    {
        var team = new TeamDto
        {
            EntryId = row.EntryId,
            TeamName = row.TeamName,
            ManagerName = row.ManagerName,
            SharksPoints = row.SharksPoints,
            Note = row.Note
        };

        if (response is null || response.Picks.Count == 0)
        {
            team.Note ??= "No team in this gameweek.";
            return team;
        }

        var positions = response.Picks.ToDictionary(pick => pick.PlayerId, pick => pick.Position);

        team.Chip = response.ActiveChip;
        team.TransferCost = response.History?.EventTransfersCost ?? 0;
        team.Subs = response.AutomaticSubs
            // Always the same order, also from the saved copy.
            .OrderBy(sub => positions.GetValueOrDefault(sub.InId))
            .Select(sub => new TeamSubDto { InId = sub.InId, OutId = sub.OutId })
            .ToList();
        team.Players = response.Picks
            .OrderBy(pick => pick.Position)
            .Select(pick => players.Map(pick, TeamMath.CountTimes(pick, response.ActiveChip)))
            .ToList();

        var sum = TeamMath.GetScore(response, players);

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

    // Every minute during a match, and also when one starts soon.
    private int GetRefreshSeconds(List<FplFixture> fixtures)
    {
        var untilChange = FixtureCacheTime.Get(fixtures, _clock.GetUtcNow());

        return (int)Math.Clamp(untilChange.TotalSeconds, 60, 300);
    }
}

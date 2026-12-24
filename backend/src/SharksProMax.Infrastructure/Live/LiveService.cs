using Microsoft.Extensions.Logging;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Application.Scoring;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Infrastructure.Live;

// Collects what the live stories need. It does no work by itself: it only runs
// when somebody visits, and everything from FPL comes out of the shared cache.
public class LiveService
{
    // From this long before the deadline we talk about the next gameweek.
    private static readonly TimeSpan CloseToDeadline = TimeSpan.FromDays(3);

    // Teams of a final gameweek only make a few extra stories, so nobody has to
    // wait longer than this for them.
    private static readonly TimeSpan ShortWait = TimeSpan.FromSeconds(2);

    private readonly FplApi _fplApi;
    private readonly FplScoreReader _reader;
    private readonly LeaderboardService _leaderboards;
    private readonly LiveSettings _settings;
    private readonly LastLiveAnswer _last;
    private readonly TimeProvider _clock;
    private readonly ILogger<LiveService> _logger;

    public LiveService(
        FplApi fplApi,
        FplScoreReader reader,
        LeaderboardService leaderboards,
        LiveSettings settings,
        LastLiveAnswer last,
        TimeProvider clock,
        ILogger<LiveService> logger)
    {
        _fplApi = fplApi;
        _reader = reader;
        _leaderboards = leaderboards;
        _settings = settings;
        _last = last;
        _clock = clock;
        _logger = logger;
    }

    // Null means: no live stories now, use the others.
    public async Task<LiveDto?> GetAsync(CancellationToken cancellationToken)
    {
        if (!_settings.IsOn)
        {
            return null;
        }

        try
        {
            // The minute of the cache can run out between reading the board and
            // reading the players. Then the two would not agree, so try again.
            for (var attempt = 0; attempt < 3; attempt++)
            {
                if (await TryBuildAsync(cancellationToken) is { } live)
                {
                    _last.Save(live);
                    return live;
                }
            }

            return null;
        }
        catch (FplUnavailableException exception)
        {
            _logger.LogWarning(exception, "FPL is down, so live stories use the last answer");

            return _last.Get() is { } old ? MarkAsOld(old) : null;
        }
    }

    // When FPL is down, the table shows the same last scores as the stories.
    // Null when we have nothing newer than the board that was found.
    public async Task<GameweekLeaderboardDto?> GetKeptBoardAsync(
        int? gameweek, GameweekLeaderboardDto? found, CancellationToken cancellationToken)
    {
        // FPL works and has started a new season, so the old scores are over.
        if (await _reader.TryGetSeasonAsync(cancellationToken) is { LatestGameweek: 0 })
        {
            return null;
        }

        var kept = _settings.IsOn ? _last.Get()?.Board : null;

        return kept is not null
            && kept.GameweekId > (found?.GameweekId ?? 0)
            && (gameweek is null || gameweek == kept.GameweekId)
                ? MarkAsSaved(kept)
                : null;
    }

    private async Task<LiveDto?> TryBuildAsync(CancellationToken cancellationToken)
    {
        var season = await _reader.GetSeasonAsync(cancellationToken);
        var gameweek = season.LatestGameweek;

        // Before the first gameweek there is nothing to tell.
        if (gameweek == 0)
        {
            return null;
        }

        var isFinal = season.FinalGameweeks.Contains(gameweek);
        var points = await _fplApi.GetLiveAsync(gameweek, isFinal);
        var board = await _leaderboards.GetGameweekAsync(gameweek, cancellationToken);

        if (board is null)
        {
            return null;
        }

        if (board.IsSavedCopy)
        {
            throw new FplUnavailableException("live scores");
        }

        var teams = await GetTeamsAsync(board, gameweek, season);

        if (points != await _fplApi.GetLiveAsync(gameweek, isFinal))
        {
            return null;
        }

        var bootstrap = await _fplApi.GetBootstrapAsync(cancellationToken);
        var fixtures = await _fplApi.GetFixturesAsync(gameweek, cancellationToken);
        var clubs = bootstrap.Teams.ToDictionary(club => club.Id, club => club.Name);
        var now = _clock.GetUtcNow();
        var phase = GetPhase(isFinal, fixtures, season, now);

        var owned = teams
            .SelectMany(team => team.Response.Picks)
            .Select(pick => pick.PlayerId)
            .ToHashSet();

        var scores = points.Players.ToDictionary(player => player.Id);
        var beforeToday = GetPointsBeforeToday(points, fixtures);

        return new LiveDto
        {
            GameweekId = gameweek,
            Phase = phase,
            // A final gameweek has nothing new, so "now" is honest there.
            UpdatedAt = isFinal ? now : points.FetchedAt,
            RefreshSeconds = phase == LivePhase.Live ? 60 : 300,
            NextGameweekId = season.NextGameweek,
            NextDeadline = season.NextGameweek is { } next ? season.Deadlines[next] : null,
            Board = board,
            Teams = teams
                .Select(team => new LiveTeamDto
                {
                    EntryId = team.EntryId,
                    Chip = team.Response.ActiveChip,
                    Picks = team.Response.Picks
                        .Select(pick => new LivePickDto
                        {
                            PlayerId = pick.PlayerId,
                            Position = pick.Position,
                            Multiplier = pick.Multiplier,
                            IsCaptain = pick.IsCaptain,
                            IsViceCaptain = pick.IsViceCaptain
                        })
                        .ToList(),
                    PointsBeforeToday = beforeToday is null
                        ? null
                        : FplScoreReader.ScoreTeam(team.Response, beforeToday, isFinal).SharksPoints
                })
                .ToList(),
            Players = bootstrap.Elements
                .Where(player => owned.Contains(player.Id) && scores.ContainsKey(player.Id))
                .Select(player => MapPlayer(player, scores[player.Id], clubs))
                .ToList(),
            Matches = fixtures
                .OrderBy(fixture => fixture.KickoffTime)
                .ThenBy(fixture => fixture.Id)
                .Select(fixture => MapMatch(fixture, clubs))
                .ToList()
        };
    }

    private record Team(int EntryId, FplPicksResponse Response);

    private async Task<List<Team>> GetTeamsAsync(
        GameweekLeaderboardDto board, int gameweek, SeasonInfo season)
    {
        var jobs = board.Entries
            .Where(entry => !entry.HasLeft && entry.Note is null)
            .Select(async entry =>
            {
                try
                {
                    // FplHealth lets only 4 of these talk to FPL at once.
                    var team = await _fplApi.GetPicksAsync(entry.EntryId, gameweek, season);

                    return team.Picks.Count == 15 ? new Team(entry.EntryId, team) : null;
                }
                catch (FplUnavailableException)
                {
                    // Without a team there are fewer stories about them, but
                    // everybody else still gets theirs.
                    return null;
                }
            })
            .ToList();

        var all = Task.WhenAll(jobs);

        if (season.FinalGameweeks.Contains(gameweek))
        {
            // The slow ones carry on, so they are ready for the next visit.
            await Task.WhenAny(all, Task.Delay(ShortWait));
        }
        else
        {
            await all;
        }

        return jobs
            .Where(job => job.IsCompletedSuccessfully)
            .Select(job => job.Result)
            .OfType<Team>()
            .ToList();
    }

    private static string GetPhase(
        bool isFinal, List<FplFixture> fixtures, SeasonInfo season, DateTimeOffset now)
    {
        if (isFinal)
        {
            return season.NextGameweek is { } next && season.Deadlines[next] - now <= CloseToDeadline
                ? LivePhase.Before
                : LivePhase.After;
        }

        var states = fixtures.Select(fixture => fixture.State).ToList();

        if (states.Contains("playing"))
        {
            return LivePhase.Live;
        }

        if (!states.Contains("over"))
        {
            return LivePhase.Locked;
        }

        return states.Contains("waiting") ? LivePhase.Between : LivePhase.Done;
    }

    // FPL splits the points by match, so we can work out what everyone had
    // before today. Nothing has to be remembered, and a restart loses nothing.
    private static Dictionary<int, int>? GetPointsBeforeToday(
        FplLiveResponse points, List<FplFixture> fixtures)
    {
        var today = fixtures
            .Where(fixture => fixture.State != "waiting" && fixture.KickoffTime is not null)
            .Select(fixture => fixture.KickoffTime!.Value.UtcDateTime.Date)
            .DefaultIfEmpty()
            .Max();

        var earlier = fixtures
            .Where(fixture => fixture.KickoffTime?.UtcDateTime.Date < today)
            .Select(fixture => fixture.Id)
            .ToHashSet();

        return earlier.Count == 0
            ? null
            : points.Players.ToDictionary(
                player => player.Id,
                player => player.Matches
                    .Where(match => earlier.Contains(match.FixtureId))
                    .Sum(match => match.Reasons.Sum(reason => reason.Points)));
    }

    private static LivePlayerDto MapPlayer(
        FplPlayer player, FplLivePlayer score, Dictionary<int, string> clubs) => new()
        {
            Id = player.Id,
            Name = player.WebName,
            Club = clubs.GetValueOrDefault(player.Team, ""),
            Role = player.Role,
            Points = score.Stats.TotalPoints,
            Status = player.Status,
            Chance = player.ChanceNextGameweek,
            Matches = score.Matches
                .Select(match => new LivePlayerMatchDto
                {
                    MatchId = match.FixtureId,
                    Points = match.Reasons.Sum(reason => reason.Points),
                    Stats = match.Reasons
                        .Where(reason => reason.Value != 0)
                        .GroupBy(reason => reason.Identifier)
                        .ToDictionary(group => group.Key, group => group.First().Value)
                })
                .ToList()
        };

    private static LiveMatchDto MapMatch(
        FplFixture fixture, Dictionary<int, string> clubs) => new()
        {
            Id = fixture.Id,
            Home = clubs.GetValueOrDefault(fixture.TeamHome, ""),
            Away = clubs.GetValueOrDefault(fixture.TeamAway, ""),
            HomeScore = fixture.TeamHomeScore,
            AwayScore = fixture.TeamAwayScore,
            KickoffTime = fixture.KickoffTime,
            State = fixture.State
        };

    // A copy, so the one we keep does not change.
    private static LiveDto MarkAsOld(LiveDto old) => new()
    {
        GameweekId = old.GameweekId,
        Phase = old.Phase,
        UpdatedAt = old.UpdatedAt,
        IsOld = true,
        RefreshSeconds = 60,
        NextGameweekId = old.NextGameweekId,
        NextDeadline = old.NextDeadline,
        Board = MarkAsSaved(old.Board),
        Teams = old.Teams,
        Players = old.Players,
        Matches = old.Matches
    };

    private static GameweekLeaderboardDto MarkAsSaved(GameweekLeaderboardDto board) => new()
    {
        GameweekId = board.GameweekId,
        LastUpdated = board.LastUpdated,
        IsProvisional = board.IsProvisional,
        IsSavedCopy = true,
        HasEntries = board.HasEntries,
        Winners = board.Winners,
        WinnerIsFinal = board.WinnerIsFinal,
        Entries = board.Entries
    };
}

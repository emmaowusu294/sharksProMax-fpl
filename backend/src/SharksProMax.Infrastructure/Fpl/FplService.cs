using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Fpl;

// Turns FPL's data into the simpler shapes our website uses.
public class FplService : IFplService
{
    private readonly FplApi _fplApi;
    private readonly FplCache _cache;

    public FplService(FplApi fplApi, FplCache cache)
    {
        _fplApi = fplApi;
        _cache = cache;
    }

    public async Task<GameweekStatusDto> GetCurrentGameweekAsync(
        CancellationToken cancellationToken = default)
    {
        var bootstrap = await _fplApi.GetBootstrapAsync(cancellationToken);

        var current = bootstrap.Events.FirstOrDefault(e => e.IsCurrent);
        var next = bootstrap.Events.FirstOrDefault(e => e.IsNext);

        // Stay on the current gameweek until FPL says it is completely done.
        if (current is not null && (!current.Finished || !current.DataChecked))
        {
            return MapGameweek(current);
        }

        // Then move to the next one. After gameweek 38 there is no next one,
        // so we stay on the last.
        var gameweek = next ?? current
            ?? throw new InvalidOperationException(
                "FPL did not say which gameweek is active.");

        return MapGameweek(gameweek);
    }

    public async Task<IReadOnlyList<GameweekDto>> GetGameweeksAsync(
        CancellationToken cancellationToken = default)
    {
        var bootstrap = await _fplApi.GetBootstrapAsync(cancellationToken);

        return bootstrap.Events
            .Select(e => new GameweekDto
            {
                Id = e.Id,
                Name = $"Gameweek {e.Id}",
                DeadlineTime = e.DeadlineTime
            })
            .ToList();
    }

    public async Task<IReadOnlyList<FplLeagueManagerDto>> GetLeagueManagersAsync(
        CancellationToken cancellationToken = default)
    {
        var league = await _fplApi.GetLeagueAsync(cancellationToken);

        return league
            .Select(entry => new FplLeagueManagerDto
            {
                EntryId = entry.EntryId,
                ManagerName = entry.PlayerName,
                TeamName = entry.EntryName
            })
            .ToList();
    }

    public async Task<IReadOnlyList<FixtureDto>> GetFixturesAsync(
        int gameweek,
        CancellationToken cancellationToken = default)
    {
        return await _cache.GetAsync(
            $"fixtures-{gameweek}",
            () => LoadFixturesAsync(gameweek),
            fixtures => FixtureCacheTime.Get(fixtures, DateTimeOffset.UtcNow),
            cancellationToken);
    }

    private async Task<List<FixtureDto>> LoadFixturesAsync(int gameweek)
    {
        // Fixtures only contain team and player IDs.
        // The names come from the bootstrap data.
        var bootstrap = await _fplApi.GetBootstrapAsync();
        var fixtures = await _fplApi.GetFixturesAsync(gameweek);

        var teams = bootstrap.Teams.ToDictionary(team => team.Id);
        var players = bootstrap.Elements.ToDictionary(player => player.Id);

        return fixtures
            .Select(fixture => MapFixture(fixture, gameweek, teams, players))
            .OrderBy(fixture => fixture.KickoffTime)
            .ToList();
    }

    private static FixtureDto MapFixture(
        FplFixture fixture,
        int gameweek,
        Dictionary<int, FplTeam> teams,
        Dictionary<int, FplPlayer> players)
    {
        if (!teams.TryGetValue(fixture.TeamHome, out var home) ||
            !teams.TryGetValue(fixture.TeamAway, out var away))
        {
            throw new InvalidOperationException(
                "A fixture has a team we do not know.");
        }

        return new FixtureDto
        {
            Id = fixture.Id,
            Gameweek = fixture.Event ?? gameweek,

            HomeTeamId = home.Id,
            HomeTeamName = home.Name,
            HomeTeamShortName = home.ShortName,
            HomeTeamBadgeUrl = GetBadgeUrl(home),

            AwayTeamId = away.Id,
            AwayTeamName = away.Name,
            AwayTeamShortName = away.ShortName,
            AwayTeamBadgeUrl = GetBadgeUrl(away),

            HomeScore = fixture.TeamHomeScore,
            AwayScore = fixture.TeamAwayScore,

            KickoffTime = fixture.KickoffTime,

            Started = fixture.Started,
            Finished = fixture.Finished,
            FinishedProvisional = fixture.FinishedProvisional,
            Minutes = fixture.Minutes,

            Events =
            [
                .. GetEvents(fixture, "goals_scored", "goal", players),

                // For own goals, the team is the scorer's own team.
                .. GetEvents(fixture, "own_goals", "own_goal", players),

                .. GetEvents(fixture, "assists", "assist", players)
            ]
        };
    }

    // Reads one kind of event, such as goals, for both teams.
    private static IEnumerable<FixtureEventDto> GetEvents(
        FplFixture fixture,
        string fplName,
        string ourName,
        Dictionary<int, FplPlayer> players)
    {
        var stat = fixture.Stats.FirstOrDefault(s => s.Identifier == fplName);

        if (stat is null)
        {
            yield break;
        }

        var bothTeams = stat.Home
            .Select(value => (Value: value, TeamId: fixture.TeamHome))
            .Concat(stat.Away
                .Select(value => (Value: value, TeamId: fixture.TeamAway)));

        foreach (var (value, teamId) in bothTeams)
        {
            if (!players.TryGetValue(value.Element, out var player))
            {
                continue;
            }

            // A player with 2 goals becomes 2 events.
            for (var i = 0; i < value.Value; i++)
            {
                yield return new FixtureEventDto
                {
                    Type = ourName,
                    PlayerId = player.Id,
                    PlayerName = player.WebName,
                    PlayerImageUrl = GetPlayerImageUrl(player),
                    TeamId = teamId,

                    // FPL does not tell us the minute.
                    Minute = 0
                };
            }
        }
    }

    private static string GetBadgeUrl(FplTeam team) =>
        $"https://resources.premierleague.com/premierleague/badges/t{team.Code}.svg";

    // FPL codes can start with "p", but the picture address needs only numbers.
    private static string GetPlayerImageUrl(FplPlayer player) =>
        "https://resources.premierleague.com/premierleague25/photos/players/" +
        $"110x140/{player.OptaCode.TrimStart('p')}.png";

    private static GameweekStatusDto MapGameweek(FplEvent gameweek)
    {
        return new GameweekStatusDto
        {
            Id = gameweek.Id,
            DeadlineTime = gameweek.DeadlineTime,
            IsCurrent = gameweek.IsCurrent,
            IsNext = gameweek.IsNext,
            Finished = gameweek.Finished,
            DataChecked = gameweek.DataChecked
        };
    }
}

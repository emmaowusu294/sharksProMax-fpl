using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Teams;

// Finds the name, the club, the matches and the points of a player in one
// gameweek, in answers from FPL that we already have.
public class PlayerFinder : IPlayerSource
{
    private readonly Dictionary<int, FplPlayer> _players;
    private readonly Dictionary<int, FplTeam> _clubs;
    private readonly Dictionary<int, FplLivePlayer> _scores;
    private readonly List<FplFixture> _fixtures;

    public PlayerFinder(
        FplBootstrapResponse bootstrap, List<FplFixture> fixtures, FplLiveResponse live)
    {
        _players = bootstrap.Elements.ToDictionary(player => player.Id);
        _clubs = bootstrap.Teams.ToDictionary(club => club.Id);
        _scores = live.Players.ToDictionary(player => player.Id);
        _fixtures = fixtures.OrderBy(fixture => fixture.KickoffTime).ToList();
    }

    public bool HasAll(List<FplPick> picks) =>
        picks.Count == 15 && picks.All(pick => _scores.ContainsKey(pick.PlayerId));

    public TeamPlayerDto Map(FplPick pick, int times)
    {
        var player = _players.GetValueOrDefault(pick.PlayerId);
        var score = _scores.GetValueOrDefault(pick.PlayerId);
        var club = FindClub(pick.PlayerId, player, score);
        var matches = FindMatches(club, score);

        AddMissingPoints(matches, score);

        return new TeamPlayerDto
        {
            Id = pick.PlayerId,
            Name = player?.WebName ?? "Unknown player",
            Club = club?.Name ?? "",
            ClubCode = club?.ShortName ?? "",
            Role = player?.Role ?? 0,
            Position = pick.Position,
            IsCaptain = pick.IsCaptain,
            IsViceCaptain = pick.IsViceCaptain,
            Times = times,
            Points = score?.Stats.TotalPoints ?? 0,
            Matches = matches
        };
    }

    // FPL only tells us the club of today. Someone who moved in January played
    // the older gameweeks for another club, and the match list shows which one.
    private FplTeam? FindClub(int playerId, FplPlayer? player, FplLivePlayer? score)
    {
        var played = _fixtures
            .Where(fixture => score?.Matches.Any(match => match.FixtureId == fixture.Id) == true)
            .ToList();

        foreach (var fixture in played)
        {
            if (fixture.Stats.Any(stat => stat.Home.Any(item => item.Element == playerId)))
            {
                return _clubs.GetValueOrDefault(fixture.TeamHome);
            }

            if (fixture.Stats.Any(stat => stat.Away.Any(item => item.Element == playerId)))
            {
                return _clubs.GetValueOrDefault(fixture.TeamAway);
            }
        }

        // Not in the list, for example because he did not play. Today's club is
        // right, unless it was not in his match. Then we do not guess.
        return player is not null && played.All(fixture => IsIn(fixture, player.Team))
            ? _clubs.GetValueOrDefault(player.Team)
            : null;
    }

    private static bool IsIn(FplFixture fixture, int clubId) =>
        fixture.TeamHome == clubId || fixture.TeamAway == clubId;

    private List<TeamPlayerMatchDto> FindMatches(FplTeam? club, FplLivePlayer? score) =>
        _fixtures
            .Select(fixture => (
                Fixture: fixture,
                Played: score?.Matches.FirstOrDefault(match => match.FixtureId == fixture.Id)))
            // Before kick-off FPL may not list the match under the player yet.
            .Where(item => item.Played is not null
                || (club is not null && IsIn(item.Fixture, club.Id)))
            .Select(item => new TeamPlayerMatchDto
            {
                MatchId = item.Fixture.Id,
                Home = GetName(item.Fixture.TeamHome),
                Away = GetName(item.Fixture.TeamAway),
                HomeScore = item.Fixture.TeamHomeScore,
                AwayScore = item.Fixture.TeamAwayScore,
                KickoffTime = item.Fixture.KickoffTime,
                State = item.Fixture.State,
                Minutes = item.Played?.Reasons
                    .FirstOrDefault(reason => reason.Identifier == "minutes")?.Value ?? 0,
                Reasons = (item.Played?.Reasons ?? [])
                    .Where(reason => reason.Value != 0 || reason.Points != 0)
                    .Select(reason => new PointReasonDto
                    {
                        Name = reason.Identifier,
                        Count = reason.Value,
                        Points = reason.Points
                    })
                    .ToList()
            })
            .ToList();

    // FPL can correct a score by hand without saying why. The list must still
    // add up, so the rest gets its own line.
    private static void AddMissingPoints(List<TeamPlayerMatchDto> matches, FplLivePlayer? score)
    {
        var missing = (score?.Stats.TotalPoints ?? 0)
            - matches.Sum(match => match.Reasons.Sum(reason => reason.Points));

        if (missing != 0 && matches.Count > 0)
        {
            matches[^1].Reasons =
                [.. matches[^1].Reasons, new PointReasonDto { Name = "other", Count = 1, Points = missing }];
        }
    }

    private string GetName(int clubId) => _clubs.GetValueOrDefault(clubId)?.Name ?? "";
}

using System.Net;
using System.Net.Http.Json;
using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Integration.Tests;

// The pitch and the compare page both use this endpoint.
public class TeamApiTests : IAsyncLifetime
{
    private TestDatabase _database = null!;

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 8);
    }

    public async Task DisposeAsync() => await _database.DisposeAsync();

    private TestApi CreateApi(string? setting = null)
    {
        var api = new TestApi(_database) { LiveSetting = setting };
        api.Fpl.IsFinal = false;
        api.Fpl.HasLiveTeams = true;

        return api;
    }

    private static int Sum(TeamDto team) =>
        team.Players.Sum(player => player.Points * player.Times) - team.TransferCost;

    [Fact]
    public async Task The_pitch_adds_up_to_the_table_with_our_chip_rules()
    {
        using var api = CreateApi();
        var client = api.CreateSecureClient();
        var table = (await client.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard"))!;

        foreach (var id in new[] { 1, 2, 3 })
        {
            var answer = (await client.GetFromJsonAsync<TeamsDto>($"/api/gameweeks/5/teams?entryIds={id}"))!;
            var team = answer.Teams.Single();

            Assert.Equal(15, team.Players.Count);
            Assert.True(team.AddsUp);
            Assert.Equal(table.Entries.Single(entry => entry.EntryId == id).SharksPoints, team.SharksPoints);
            Assert.Equal(team.SharksPoints, Sum(team));
            Assert.All(team.Players.Where(player => player.Position > 11), player => Assert.Equal(0, player.Times));
        }
    }

    [Fact]
    public async Task The_owners_are_counted_from_the_same_teams()
    {
        using var api = CreateApi();
        var client = api.CreateSecureClient();
        var owners = (await client.GetFromJsonAsync<OwnersDto>("/api/gameweeks/5/owners"))!;
        var counts = new Dictionary<int, int>();
        var withPlayers = 0;

        foreach (var id in new[] { 1, 2, 3, 8 })
        {
            var team = (await client.GetFromJsonAsync<TeamsDto>($"/api/gameweeks/5/teams?entryIds={id}"))!.Teams[0];
            withPlayers += team.Players.Count > 0 ? 1 : 0;

            foreach (var player in team.Players)
            {
                counts[player.Id] = counts.GetValueOrDefault(player.Id) + 1;
            }
        }

        Assert.Equal(withPlayers, owners.TeamCount);
        Assert.Equal(counts.OrderBy(pair => pair.Key), owners.Owners.OrderBy(pair => pair.Key));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(6)]
    [InlineData(99)]
    public async Task Nobody_can_see_who_owns_whom_before_the_deadline(int gameweek)
    {
        using var api = CreateApi();
        var response = await api.CreateSecureClient().GetAsync($"/api/gameweeks/{gameweek}/owners");

        Assert.NotEqual(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task A_triple_captain_counts_twice_and_the_armband_can_move()
    {
        using var api = CreateApi();
        var team = (await api.CreateSecureClient()
            .GetFromJsonAsync<TeamsDto>("/api/gameweeks/teams?entryIds=1"))!.Teams.Single();

        // They picked player 8, but FPL tripled the vice-captain, player 9.
        Assert.Equal("3xc", team.Chip);
        Assert.Equal(9, team.Players.Single(player => player.Times == 2).Id);
        Assert.Equal(8, team.Players.Single(player => player.IsCaptain).Id);
        Assert.Equal(4, team.TransferCost);
        Assert.Equal(71, team.SharksPoints);
    }

    [Fact]
    public async Task It_shows_the_matches_and_where_the_points_came_from()
    {
        using var api = CreateApi();
        var answer = (await api.CreateSecureClient()
            .GetFromJsonAsync<TeamsDto>("/api/gameweeks/teams?entryIds=3"))!;
        var player = answer.Teams[0].Players.Single(item => item.Id == 5);

        Assert.False(answer.IsFinal);
        Assert.Equal(60, answer.RefreshSeconds);
        Assert.Equal(6, answer.NextGameweekId);

        // The club has two matches in this gameweek. He got his points in one.
        Assert.Equal(["over", "playing"], player.Matches.Select(match => match.State));
        Assert.Equal(90, player.Matches[0].Minutes);
        Assert.Equal(5, player.Matches[0].Reasons.Sum(reason => reason.Points));
        Assert.Empty(player.Matches[1].Reasons);
        Assert.Equal("ARS", player.ClubCode);
    }

    [Fact]
    public async Task A_player_who_moved_keeps_the_club_of_that_gameweek()
    {
        using var api = CreateApi();
        // Player 10 is at Arsenal now, but the match list has him at Spurs.
        api.Fpl.HasLiveTeams = false;
        api.Fpl.HomeClub = 2;

        var team = (await api.CreateSecureClient()
            .GetFromJsonAsync<TeamsDto>("/api/gameweeks/teams?entryIds=3"))!.Teams[0];

        Assert.Equal("TOT", team.Players.Single(player => player.Id == 10).ClubCode);
        Assert.Equal("ARS", team.Players.Single(player => player.Id == 11).ClubCode);
    }

    [Fact]
    public async Task When_the_players_do_not_add_up_we_keep_the_table_score()
    {
        using var api = CreateApi();
        api.Fpl.HasLiveTeams = false;
        api.Fpl.IsFinal = true;

        // Here the score comes from FPL's own history: 99 + 3 points.
        var team = (await api.CreateSecureClient()
            .GetFromJsonAsync<TeamsDto>("/api/gameweeks/5/teams?entryIds=3"))!.Teams[0];

        Assert.Equal(102, team.SharksPoints);
        Assert.NotEqual(102, Sum(team));
        Assert.False(team.AddsUp);
    }

    [Fact]
    public async Task Someone_without_a_team_that_gameweek_gets_a_reason()
    {
        using var api = CreateApi();

        // Manager 8 started in gameweek 3.
        var teams = (await api.CreateSecureClient()
            .GetFromJsonAsync<TeamsDto>("/api/gameweeks/1/teams?entryIds=8&entryIds=3"))!.Teams;

        Assert.Equal([8, 3], teams.Select(team => team.EntryId));
        Assert.Empty(teams[0].Players);
        Assert.Equal(0, teams[0].SharksPoints);
        Assert.Contains("No FPL team yet", teams[0].Note);
        Assert.Equal(0, api.Fpl.CountCalls("/entry/8/event/1/"));
    }

    [Theory]
    [InlineData("/api/gameweeks/6/teams?entryIds=3", HttpStatusCode.NotFound)]    // before the deadline
    [InlineData("/api/gameweeks/0/teams?entryIds=3", HttpStatusCode.NotFound)]
    [InlineData("/api/gameweeks/5/teams?entryIds=77", HttpStatusCode.NotFound)]   // not a member
    [InlineData("/api/gameweeks/5/teams", HttpStatusCode.BadRequest)]
    [InlineData("/api/gameweeks/5/teams?entryIds=1&entryIds=2&entryIds=3", HttpStatusCode.BadRequest)]
    public async Task Wrong_questions_never_ask_fpl_for_a_team(string path, HttpStatusCode expected)
    {
        using var api = CreateApi();

        Assert.Equal(expected, (await api.CreateSecureClient().GetAsync(path)).StatusCode);
        Assert.Equal(0, api.Fpl.CountCalls("/event/6/"));
        Assert.Equal(0, api.Fpl.CountCalls("/entry/77/"));
    }

    [Fact]
    public async Task Switched_off_or_fpl_down_only_stops_the_pitch()
    {
        using var off = CreateApi("false");
        Assert.Equal(HttpStatusCode.NoContent,
            (await off.CreateSecureClient().GetAsync("/api/gameweeks/teams?entryIds=3")).StatusCode);

        using var down = CreateApi();
        down.Fpl.IsFinal = true;
        var client = await down.CreateAdminClientAsync();

        for (var gameweek = 1; gameweek <= 5; gameweek++)
        {
            (await client.PostAsync($"/api/admin/results/{gameweek}", null)).EnsureSuccessStatusCode();
        }

        down.BreakFpl();
        Assert.Equal(HttpStatusCode.ServiceUnavailable,
            (await client.GetAsync("/api/gameweeks/teams?entryIds=3")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/members/3")).StatusCode);
    }

    [Fact]
    public async Task Fifty_visitors_cause_the_same_fpl_calls_as_one()
    {
        using var api = CreateApi();
        var client = api.CreateSecureClient();

        async Task VisitAsync(string path) =>
            (await client.GetAsync(path)).EnsureSuccessStatusCode();

        await VisitAsync("/api/gameweeks/live");
        var stories = api.Fpl.Calls.Count;

        // Home already asked for all of this, so the pitch asks for nothing.
        await Task.WhenAll(Enumerable.Range(0, 50).Select(visitor =>
            VisitAsync($"/api/gameweeks/teams?entryIds={visitor % 3 + 1}&entryIds={(visitor + 1) % 3 + 1}")));
        Assert.Equal(stories, api.Fpl.Calls.Count);

        await Task.WhenAll(Enumerable.Range(0, 50).Select(_ => VisitAsync("/api/gameweeks/4/teams?entryIds=1&entryIds=2")));
        Assert.Equal(1, api.Fpl.CountCalls("/event/4/live/"));
        Assert.Equal(2, api.Fpl.CountCalls("/event/4/picks/"));
        Assert.InRange(api.Fpl.MostAtOnce, 1, 4);
    }
}

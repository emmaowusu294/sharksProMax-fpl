using System.Net;
using System.Net.Http.Json;
using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Integration.Tests;

public class LiveApiTests : IAsyncLifetime
{
    private TestDatabase _database = null!;

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 4, 6);
    }

    public async Task DisposeAsync() => await _database.DisposeAsync();

    private TestApi CreateApi(string? setting = null)
    {
        var api = new TestApi(_database) { LiveSetting = setting };
        api.Fpl.IsFinal = false;
        api.Fpl.HasLiveTeams = true;

        return api;
    }

    [Fact]
    public async Task The_table_and_the_live_players_give_the_same_scores()
    {
        using var api = CreateApi();
        var client = api.CreateSecureClient();
        var live = (await client.GetFromJsonAsync<LiveDto>("/api/gameweeks/live"))!;
        var table = (await client.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard"))!;

        Assert.Equal(LivePhase.Live, live.Phase);
        Assert.Equal(5, live.Teams.Count);

        // Add everything up again, by hand.
        var points = live.Players.ToDictionary(player => player.Id, player => player.Points);

        foreach (var team in live.Teams)
        {
            var row = table.Entries.Single(entry => entry.EntryId == team.EntryId);

            Assert.Equal(team.Picks.Sum(pick => pick.Multiplier * points[pick.PlayerId]), row.FplPoints);
            Assert.Equal(row.SharksPoints,
                live.Board.Entries.Single(entry => entry.EntryId == team.EntryId).SharksPoints);
        }

        // Players 1 to 11 give 66. Manager 1 tripled player 9 (+18), and we
        // take off 9 for the third time and 4 for a transfer: 66 + 9 - 4.
        Assert.Equal(71, table.Entries.Single(entry => entry.EntryId == 1).SharksPoints);
        // Manager 2 has the captain twice (+8), and the bench does not count.
        Assert.Equal(74, table.Entries.Single(entry => entry.EntryId == 2).SharksPoints);
        Assert.All(table.Entries, entry => Assert.True(entry.IsProvisional));
        Assert.False(table.WinnerIsFinal);
    }

    [Fact]
    public async Task It_knows_what_everyone_had_before_today()
    {
        using var api = CreateApi();
        var live = (await api.CreateSecureClient().GetFromJsonAsync<LiveDto>("/api/gameweeks/live"))!;

        // Only players 1 to 8 played yesterday: 36, and the captain (8) twice.
        Assert.Equal(44, live.Teams.Single(team => team.EntryId == 3).PointsBeforeToday);
        // Manager 1 tripled player 9, who had not played: 36 - 4.
        Assert.Equal(32, live.Teams.Single(team => team.EntryId == 1).PointsBeforeToday);
    }

    [Fact]
    public async Task Fifty_visitors_cause_the_same_fpl_calls_as_one()
    {
        using var api = CreateApi();
        var client = api.CreateSecureClient();

        async Task VisitAsync()
        {
            (await client.GetAsync("/api/gameweeks/live")).EnsureSuccessStatusCode();
            (await client.GetAsync("/api/gameweeks/leaderboard")).EnsureSuccessStatusCode();
        }

        await Task.WhenAll(Enumerable.Range(0, 50).Select(_ => VisitAsync()));
        var calls = api.Fpl.Calls.Count;

        await Task.WhenAll(Enumerable.Range(0, 50).Select(_ => VisitAsync()));

        Assert.Equal(calls, api.Fpl.Calls.Count);
        Assert.Equal(1, api.Fpl.CountCalls("/live/"));
        Assert.Equal(1, api.Fpl.CountCalls("bootstrap"));
        Assert.Equal(1, api.Fpl.CountCalls("fixtures"));
        Assert.Equal(5, api.Fpl.CountCalls("/picks/"));   // one for each member
        Assert.Equal(1, api.Fpl.CountCalls("standings"));  // the newest team names
        Assert.Equal(9, calls);
        Assert.InRange(api.Fpl.MostAtOnce, 1, 4);
    }

    [Fact]
    public async Task One_missing_team_does_not_stop_the_others()
    {
        using var api = CreateApi();
        api.Fpl.MissingPath = "/entry/6/event";
        var client = api.CreateSecureClient();

        for (var visit = 0; visit < 5; visit++)
        {
            var live = (await client.GetFromJsonAsync<LiveDto>("/api/gameweeks/live"))!;

            Assert.Equal(4, live.Teams.Count);
            // Their score comes from the older way: 99 + 6.
            Assert.Equal(105, live.Board.Entries.Single(entry => entry.EntryId == 6).FplPoints);
        }

        Assert.Equal(1, api.Fpl.CountCalls("/entry/6/event"));
    }

    [Theory]
    [InlineData("false")]
    [InlineData("False ")]
    public async Task The_switch_turns_everything_live_off(string setting)
    {
        using var api = CreateApi(setting);
        var client = api.CreateSecureClient();

        Assert.Equal(HttpStatusCode.NoContent, (await client.GetAsync("/api/gameweeks/live")).StatusCode);

        // The table works as before, with the points from FPL's own history.
        var table = (await client.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard"))!;
        Assert.Equal(102, table.Entries.Single(entry => entry.EntryId == 3).FplPoints);
    }

    [Fact]
    public async Task When_fpl_is_down_we_show_the_last_answer_and_its_time()
    {
        using var api = CreateApi();
        var client = api.CreateSecureClient();
        var before = (await client.GetFromJsonAsync<LiveDto>("/api/gameweeks/live"))!;

        api.BreakFpl();
        api.Clock.Now = api.Clock.Now.AddMinutes(7);

        var after = (await client.GetFromJsonAsync<LiveDto>("/api/gameweeks/live"))!;
        var table = (await client.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard"))!;
        var page = (await client.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/5/leaderboard"))!;

        Assert.False(before.IsOld);
        Assert.True(after.IsOld);
        Assert.Equal(before.UpdatedAt, after.UpdatedAt);

        foreach (var board in new[] { after.Board, table, page })
        {
            Assert.True(board.IsSavedCopy);
            Assert.Equal(
                before.Board.Entries.Select(entry => entry.SharksPoints),
                board.Entries.Select(entry => entry.SharksPoints));
        }
    }

    [Fact]
    public async Task After_a_restart_with_fpl_down_there_is_nothing_live()
    {
        using var api = CreateApi();
        api.BreakFpl();

        var response = await api.CreateSecureClient().GetAsync("/api/gameweeks/live");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task A_final_gameweek_talks_about_the_next_deadline()
    {
        using var api = CreateApi();
        api.Fpl.IsFinal = true;

        // Gameweek 6 has its deadline on 8 September at 10:00.
        api.Clock.Now = new(2026, 9, 5, 9, 0, 0, TimeSpan.Zero);
        var early = (await api.CreateSecureClient().GetFromJsonAsync<LiveDto>("/api/gameweeks/live"))!;
        api.Clock.Now = api.Clock.Now.AddHours(2);
        var late = (await api.CreateSecureClient().GetFromJsonAsync<LiveDto>("/api/gameweeks/live"))!;

        Assert.Equal(LivePhase.After, early.Phase);
        Assert.Equal(LivePhase.Before, late.Phase);
        Assert.Equal(6, late.NextGameweekId);
        Assert.True(late.Board.WinnerIsFinal || !late.Board.HasEntries);
    }
}

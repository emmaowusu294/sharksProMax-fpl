using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Integration.Tests;

// Our own copy of the pitches of finished gameweeks.
public class SavedPitchTests : IAsyncLifetime
{
    private TestDatabase _database = null!;
    private TestApi _api = null!;
    private HttpClient _admin = null!;

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 8);
        _api = new TestApi(_database);
        _api.Fpl.HasLiveTeams = true;
        _api.Fpl.AddsUp = true;
        _admin = await _api.CreateAdminClientAsync();
    }

    public async Task DisposeAsync()
    {
        await _api.DisposeAsync();
        await _database.DisposeAsync();
    }

    private async Task<SavedGameweek> SaveAsync(int gameweek)
    {
        var response = await _admin.PostAsync($"/api/admin/results/{gameweek}", null);
        response.EnsureSuccessStatusCode();

        return (await response.Content.ReadFromJsonAsync<SavedGameweek>())!;
    }

    // Everything on the pitch, without the time and the next deadline.
    private async Task<string> ReadTeamsAsync(string path)
    {
        var answer = JsonNode.Parse(await _admin.GetStringAsync(path))!;

        return answer["teams"]!.ToJsonString() + answer["isFinal"] + answer["refreshSeconds"];
    }

    // Every saved row as text, so any change at all is found.
    private Task<string> ReadRowsAsync() => _database.ReadAsync<string>("""
        SELECT concat(
            (SELECT json_agg(x ORDER BY x."Id") FROM "SavedTeams" x),
            (SELECT json_agg(x ORDER BY x."TeamId", x."Position") FROM "SavedPicks" x),
            (SELECT json_agg(x ORDER BY x."Gameweek", x."PlayerId") FROM "SavedPlayers" x),
            (SELECT json_agg(x ORDER BY x."Id") FROM "GameweekResults" x))
        """);

    [Fact]
    public async Task The_saved_pitch_is_the_same_as_the_one_from_fpl()
    {
        string[] paths =
        [
            "/api/gameweeks/5/teams?entryIds=1&entryIds=2", "/api/gameweeks/5/teams?entryIds=3",
            "/api/gameweeks/4/teams?entryIds=1", "/api/gameweeks/1/teams?entryIds=8&entryIds=3",
            "/api/gameweeks/1/teams?entryIds=8"
        ];
        var fromFpl = await Task.WhenAll(paths.Select(ReadTeamsAsync));

        // Manager 8 had no team in gameweek 1, so nothing is missing there.
        foreach (var gameweek in new[] { 1, 4, 5 })
        {
            Assert.Equal(new SavedGameweek(gameweek, 4, 0, 0), await SaveAsync(gameweek));
        }

        _api.Fpl.Calls.Clear();
        Assert.Equal(fromFpl, await Task.WhenAll(paths.Select(ReadTeamsAsync)));

        // And with FPL switched off.
        _api.BreakFpl();
        Assert.Equal(fromFpl, await Task.WhenAll(paths.Select(ReadTeamsAsync)));

        // Without a number we open the newest one we have.
        var newest = await _admin.GetFromJsonAsync<TeamsDto>("/api/gameweeks/teams?entryIds=1");
        Assert.Equal((5, 5, true), (newest!.GameweekId, newest.LatestGameweekId, newest.Teams[0].AddsUp));
        Assert.Equal(0, _api.Fpl.CountCalls("/picks/"));
        Assert.Equal(0, _api.Fpl.CountCalls("/live/"));
    }

    [Fact]
    public async Task It_keeps_the_whole_team()
    {
        await SaveAsync(5);
        await using var context = _database.Open();

        var team = await context.SavedTeams.Include(row => row.Picks)
            .SingleAsync(row => row.Participant.FplEntryId == 1);

        Assert.Equal(("2026/27", "3xc", 4, 15), (team.Season, team.Chip, team.TransferCost, team.Picks.Count));
        Assert.Equal(8, team.Picks.Single(pick => pick.IsCaptain).PlayerId);
        Assert.Equal((9, 3), team.Picks.Where(pick => pick.IsViceCaptain).Select(pick => (pick.PlayerId, pick.Multiplier)).Single());
        Assert.Equal((11, 12), team.Picks.Where(pick => pick.CameInForId != null).Select(pick => (pick.PlayerId, pick.CameInForId!.Value)).Single());

        // Four managers had the same 15 players, and we keep each one once.
        Assert.Equal(15, await context.SavedPlayers.CountAsync());
        var player = await context.SavedPlayers.SingleAsync(row => row.PlayerId == 5);
        Assert.Equal(("Player 5", "Arsenal", "ARS", 5), (player.Name, player.Club, player.ClubCode, player.Points));
        Assert.Contains("goals", player.Matches);
        Assert.Contains("homeScore", player.Matches);
    }

    [Fact]
    public async Task Saving_twice_changes_nothing()
    {
        await SaveAsync(5);
        var before = await ReadRowsAsync();
        _api.Clock.Now += TimeSpan.FromHours(1);

        await SaveAsync(5);
        await Task.WhenAll(SaveAsync(5), SaveAsync(5), SaveAsync(5));

        Assert.Equal(before, await ReadRowsAsync());
    }

    [Fact]
    public async Task A_gameweek_that_is_not_final_is_never_saved()
    {
        _api.Fpl.IsFinal = false;

        Assert.Equal(HttpStatusCode.Conflict, (await _admin.PostAsync("/api/admin/results/5", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await _admin.PostAsync("/api/admin/results/5/again", null)).StatusCode);

        await using var context = _database.Open();
        Assert.Empty(context.SavedTeams);
        Assert.Empty(context.SavedPlayers);
    }

    [Fact]
    public async Task A_pitch_that_is_missing_or_does_not_add_up_is_left_out()
    {
        // The scores are saved, but these are not the sum of the players.
        _api.Fpl.AddsUp = false;
        Assert.Equal(new SavedGameweek(5, 4, 0, 4), await SaveAsync(5));

        await using var context = _database.Open();
        Assert.Empty(context.SavedTeams);
        Assert.Empty(context.SavedPlayers);
    }

    [Fact]
    public async Task Scores_from_before_this_update_get_their_pitch_later()
    {
        await SaveAsync(5);
        await _database.RunAsync("""DELETE FROM "SavedTeams"; DELETE FROM "SavedPlayers";""");

        var status = await _admin.GetFromJsonAsync<List<SavedGameweek>>("/api/admin/results");
        Assert.Equal(new SavedGameweek(5, 4, 0, 4), status!.Single(row => row.GameweekId == 5));

        Assert.Equal(new SavedGameweek(5, 4, 0, 0), await SaveAsync(5));
    }

    [Fact]
    public async Task A_correction_is_shown_and_only_saved_when_the_admin_asks()
    {
        await SaveAsync(4);
        await SaveAsync(5);
        Assert.Empty((await FindCorrectionsAsync())!);

        // FPL takes 2 points away from player 3, long after the end.
        _api.Fpl.Extra[3] = -2;
        ClearMemory();
        var before = await ReadRowsAsync();

        var corrections = await FindCorrectionsAsync();
        Assert.Equal([5, 4], corrections!.Select(item => item.GameweekId));
        Assert.Contains(new CorrectionLine("Player 3", 3, 1), corrections![0].Lines);
        Assert.Contains(corrections[0].Lines, line => line.Name == "Team 3");

        // The normal button does not change anything.
        await SaveAsync(5);
        Assert.Equal(before, await ReadRowsAsync());

        // FPL is missing one team, so we change nothing at all.
        _api.Fpl.BrokenPath = "/entry/2/event/5/picks/";
        Assert.Equal(HttpStatusCode.ServiceUnavailable,
            (await _admin.PostAsync("/api/admin/results/5/again", null)).StatusCode);
        Assert.Equal(before, await ReadRowsAsync());

        _api.Fpl.BrokenPath = null;
        (await _admin.PostAsync("/api/admin/results/5/again", null)).EnsureSuccessStatusCode();

        // Only gameweek 5 has the new numbers now.
        Assert.Equal([4], (await FindCorrectionsAsync())!.Select(item => item.GameweekId));
        var board = await _admin.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/5/leaderboard");
        Assert.Equal(72, board!.Entries.Single(entry => entry.EntryId == 3).SharksPoints);
        var team = await _admin.GetFromJsonAsync<TeamsDto>("/api/gameweeks/5/teams?entryIds=3");
        Assert.True(team!.Teams[0].AddsUp);
        Assert.InRange(_api.Fpl.MostAtOnce, 1, 4);
    }

    private Task<List<Correction>?> FindCorrectionsAsync() =>
        _admin.GetFromJsonAsync<List<Correction>>("/api/admin/results/corrections");

    private void ClearMemory() => ((Microsoft.Extensions.Caching.Memory.MemoryCache)_api.Services
        .GetService(typeof(Microsoft.Extensions.Caching.Memory.IMemoryCache))!).Clear();
}

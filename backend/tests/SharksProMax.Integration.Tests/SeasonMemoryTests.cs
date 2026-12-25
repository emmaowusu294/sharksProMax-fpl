using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Integration.Tests;

// Everything the season stories know. It must be the same as what we saved, and
// it must never show a team before the deadline.
public class SeasonMemoryTests : IAsyncLifetime
{
    private const string Memory = "/api/seasons/memory";
    private const string Version = "/api/seasons/memory/version";

    private TestDatabase _database = null!;
    private TestApi _api = null!;
    private HttpClient _visitor = null!;

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 8);
        _api = new TestApi(_database);
        _api.Fpl.HasLiveTeams = true;
        _api.Fpl.AddsUp = true;
        _visitor = _api.CreateClient();
    }

    public async Task DisposeAsync()
    {
        await _api.DisposeAsync();
        await _database.DisposeAsync();
    }

    private async Task SaveAsync(params int[] gameweeks)
    {
        using var admin = await _api.CreateAdminClientAsync();
        foreach (var gameweek in gameweeks)
        {
            (await admin.PostAsync($"/api/admin/results/{gameweek}", null)).EnsureSuccessStatusCode();
        }

        // The version is remembered for a minute. Here that minute is over.
        ((MemoryCache)_api.Services.GetRequiredService<IMemoryCache>()).Clear();
    }

    [Fact]
    public async Task It_says_the_same_as_the_saved_teams()
    {
        await SaveAsync(4, 5);
        var memory = await _visitor.GetFromJsonAsync<SeasonMemoryDto>(Memory);
        await using var context = _database.Open();

        Assert.Equal([4, 5], memory!.Weeks.Select(week => week.GameweekId));
        foreach (var week in memory.Weeks)
        {
            var saved = await context.SavedTeams.Include(row => row.Picks).Include(row => row.Participant)
                .Where(row => row.Gameweek == week.GameweekId).ToListAsync();
            Assert.Equal(saved.Count, week.Teams.Count);

            foreach (var row in saved)
            {
                var team = week.Teams.Single(item => item.EntryId == row.Participant.FplEntryId);
                Assert.Equal(row.Chip, team.Chip);
                Assert.Equal(
                    row.Picks.OrderBy(pick => pick.Position).Select(pick => string.Join(",", pick.PlayerId, pick.Position,
                        pick.Multiplier, pick.IsCaptain ? 1 : pick.IsViceCaptain ? 2 : 0, pick.CameInForId ?? 0)),
                    team.Picks.Select(pick => string.Join(",", pick)));
            }

            var players = await context.SavedPlayers.Where(row => row.Gameweek == week.GameweekId).ToListAsync();
            Assert.Equal(
                players.OrderBy(row => row.PlayerId).Select(row => (row.PlayerId, row.Name, row.Club, row.Role, row.Points)),
                week.Players.Select(player => (player.Id, player.Name, player.Club, player.Role, player.Points)));
        }
    }

    [Fact]
    public async Task Nothing_of_an_open_gameweek_is_in_it()
    {
        await SaveAsync(4);

        // Gameweek 5 is on, and FPL already gives the teams of it.
        _api.Fpl.IsFinal = false;
        _api.Fpl.Calls.Clear();

        var memory = await _visitor.GetFromJsonAsync<SeasonMemoryDto>(Memory);
        var version = await _visitor.GetFromJsonAsync<SeasonMemoryVersionDto>(Version);

        Assert.Equal([4], memory!.Weeks.Select(week => week.GameweekId));
        Assert.Equal((4, memory.Version), (version!.GameweekId, version.Version));
        Assert.Equal(0, _api.Fpl.CountCalls("/picks/"));
        Assert.Equal(0, _api.Fpl.CountCalls("/transfers"));
        Assert.Equal(0, _api.Fpl.CountCalls("/event/5/"));
    }

    [Fact]
    public async Task A_new_saved_gameweek_gives_a_new_version()
    {
        await SaveAsync(4);
        var before = await _visitor.GetFromJsonAsync<SeasonMemoryVersionDto>(Version);

        await SaveAsync(5);
        var after = await _visitor.GetFromJsonAsync<SeasonMemoryVersionDto>(Version);
        var memory = await _visitor.GetFromJsonAsync<SeasonMemoryDto>(Memory);

        Assert.NotEqual(before!.Version, after!.Version);
        Assert.Equal((5, after.Version, 2), (after.GameweekId, memory!.Version, memory.Weeks.Count));
    }

    [Fact]
    public async Task More_visitors_ask_fpl_for_nothing_more()
    {
        await SaveAsync(4, 5);
        await _visitor.GetAsync(Memory);
        _api.Fpl.Calls.Clear();

        var answers = await Task.WhenAll(Enumerable.Range(0, 50).Select(_ => _visitor.GetStringAsync(Memory)));

        Assert.Single(answers.Distinct());
        Assert.Empty(_api.Fpl.Calls);
    }

    [Fact]
    public async Task It_works_while_fpl_is_down()
    {
        await SaveAsync(4, 5);
        _api.BreakFpl();

        var memory = await _visitor.GetFromJsonAsync<SeasonMemoryDto>(Memory);

        Assert.Equal(2, memory!.Weeks.Count);
        Assert.Equal(4, memory.Weeks[1].Teams.Count);
    }

    [Fact]
    public async Task Without_saved_teams_there_is_no_memory()
    {
        Assert.Equal(HttpStatusCode.NoContent, (await _visitor.GetAsync(Memory)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await _visitor.GetAsync(Version)).StatusCode);
    }

    [Theory]
    [InlineData("false", false)]
    [InlineData("False", false)]
    [InlineData("true", true)]
    [InlineData("", true)]
    public async Task One_setting_switches_only_the_new_stories_off(string setting, bool isOn)
    {
        await SaveAsync(4, 5);
        await using var api = new TestApi(_database) { SeasonStoriesSetting = setting };
        api.Fpl.HasLiveTeams = true;
        api.Fpl.AddsUp = true;
        using var client = api.CreateClient();

        var expected = isOn ? HttpStatusCode.OK : HttpStatusCode.NoContent;
        Assert.Equal(expected, (await client.GetAsync(Memory)).StatusCode);
        Assert.Equal(expected, (await client.GetAsync(Version)).StatusCode);

        // The other stories and pages do not notice.
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/gameweeks/live")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/gameweeks/5/leaderboard")).StatusCode);
    }

    // No name of a person and nothing secret, only what the pitches show too.
    [Fact]
    public async Task It_has_no_names_of_people()
    {
        await SaveAsync(5);

        var text = await _visitor.GetStringAsync(Memory);

        Assert.DoesNotContain("managerName", text, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("phone", text, StringComparison.OrdinalIgnoreCase);
    }
}

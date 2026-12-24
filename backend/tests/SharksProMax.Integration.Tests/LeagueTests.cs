using System.Net.Http.Json;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Members;

namespace SharksProMax.Integration.Tests;

// Nothing may depend on the members of today: any size, any name, and teams
// that come, go and rename themselves.
public class LeagueTests : IAsyncLifetime
{
    private TestDatabase _database = null!;
    private TestApi _api = null!;
    private HttpClient _visitor = null!;
    private HttpClient _admin = null!;

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();
        _api = new TestApi(_database);
        _visitor = _api.CreateSecureClient();
        _admin = await _api.CreateAdminClientAsync();
    }

    public async Task DisposeAsync()
    {
        await _api.DisposeAsync();
        await _database.DisposeAsync();
    }

    private static List<FakeTeam> MakeTeams(int count) =>
        [.. Enumerable.Range(1, count).Select(id => new FakeTeam(id, $"Manager {id}", $"Team {id}"))];

    private async Task<T> ReadAsync<T>(string path) => (await _visitor.GetFromJsonAsync<T>(path))!;

    private Task<NextEntries> GetNextAsync() => ReadAsync<NextEntries>("/api/gameweeks/next/entries");

    private async Task TickAsync(int gameweek, params int[] entryIds)
    {
        var list = await _admin.GetFromJsonAsync<EntryList>($"/api/admin/entries/{gameweek}");
        var ids = list!.People.Where(p => entryIds.Contains(p.EntryId)).Select(p => p.Id).ToList();
        Assert.Equal(entryIds.Length, ids.Count);

        (await _admin.PutAsJsonAsync($"/api/admin/entries/{gameweek}",
            new { memberIds = ids, confirmLateChange = true })).EnsureSuccessStatusCode();
    }

    // LEAGUE SIZE

    [Theory]
    [InlineData(1, 1)]
    [InlineData(5, 4)]  // manager 5 paid for a transfer
    [InlineData(31, 31)]
    [InlineData(50, 50)]
    [InlineData(60, 60)]
    public async Task Every_league_size_shows_everybody(int count, int winner)
    {
        var everyone = Enumerable.Range(1, count).ToArray();
        _api.Fpl.League = MakeTeams(count);
        await TestApi.AddMembersAsync(_database, everyone);
        await TickAsync(5, everyone);
        await TickAsync(6, everyone);

        Assert.Equal(count, (await ReadAsync<List<FplLeagueManagerDto>>("/api/fpl/managers")).Count);

        var board = await ReadAsync<GameweekLeaderboardDto>("/api/gameweeks/5/leaderboard");
        Assert.Equal(everyone, board.Entries.Select(e => e.EntryId).Order());
        Assert.Equal([winner], board.Winners);

        var season = await ReadAsync<PeriodLeaderboardDto>("/api/leaderboards/season");
        Assert.Equal(everyone, season.Entries.Select(e => e.EntryId).Order());

        Assert.Equal(everyone, (await GetNextAsync()).Teams.Select(team => team.EntryId).Order());
        Assert.InRange(_api.Fpl.MostAtOnce, 1, 4);
    }

    [Theory]
    [InlineData(50, 0, 1)]
    [InlineData(51, 0, 2)]
    [InlineData(60, 0, 2)]
    [InlineData(0, 60, 2)]  // before the season everybody is new
    [InlineData(55, 101, 3)]
    public async Task Nobody_is_lost_between_the_pages_of_fpl(int inTable, int isNew, int pages)
    {
        var all = MakeTeams(inTable + isNew);
        _api.Fpl.League = all[..inTable];
        _api.Fpl.Newcomers = all[inTable..];

        var managers = await ReadAsync<List<FplLeagueManagerDto>>("/api/fpl/managers");

        Assert.Equal(all.Select(team => team.Id), managers.Select(m => m.EntryId).Order());
        Assert.Equal(pages, _api.Fpl.CountCalls("standings"));

        // The last one can really join.
        (await _visitor.PostAsJsonAsync("/api/members/join", new { entryId = all[^1].Id })).EnsureSuccessStatusCode();
    }

    // NAMES

    [Fact]
    public async Task A_new_team_name_is_used_everywhere_also_in_old_weeks()
    {
        await TestApi.AddMembersAsync(_database, 1, 2, 3);
        await TickAsync(6, 2, 3);
        (await _admin.PostAsync("/api/admin/results/4", null)).EnsureSuccessStatusCode();

        // Team 2 renames itself after gameweek 4 was saved.
        _api.Fpl.League = [new(1, "Manager 1", "Team 1"), new(2, "New Person", "New Name FC"), new(3, "Manager 3", "Team 3")];
        ((Microsoft.Extensions.Caching.Memory.MemoryCache)_api.Services
            .GetService(typeof(Microsoft.Extensions.Caching.Memory.IMemoryCache))!).Clear();

        async Task<List<(string, string)>> ReadNamesAsync()
        {
            var names = new List<(string, string)>();

            foreach (var gameweek in new[] { 1, 4, 5 })
            {
                var board = await ReadAsync<GameweekLeaderboardDto>($"/api/gameweeks/{gameweek}/leaderboard");
                names.AddRange(board.Entries.Where(e => e.EntryId == 2).Select(e => (e.TeamName, e.ManagerName)));
            }

            foreach (var path in new[] { "season", "months/august" })
            {
                var period = await ReadAsync<PeriodLeaderboardDto>($"/api/leaderboards/{path}");
                names.AddRange(period.Entries.Where(e => e.EntryId == 2).Select(e => (e.TeamName, e.ManagerName)));
            }

            var page = await ReadAsync<MemberDto>("/api/members/2");
            names.Add((page.TeamName, page.ManagerName));
            names.AddRange((await GetNextAsync()).Teams.Where(t => t.EntryId == 2).Select(t => (t.TeamName, t.ManagerName)));

            var entries = await _admin.GetFromJsonAsync<EntryList>("/api/admin/entries/6");
            names.AddRange(entries!.People.Where(p => p.EntryId == 2).Select(p => (p.TeamName, p.ManagerName)));

            var members = await _admin.GetFromJsonAsync<List<AdminMember>>("/api/admin/members");
            names.AddRange(members!.Where(m => m.EntryId == 2).Select(m => (m.TeamName, m.ManagerName)));

            return names;
        }

        var found = await ReadNamesAsync();
        Assert.Equal(9, found.Count);
        Assert.All(found, name => Assert.Equal(("New Name FC", "New Person"), name));
    }

    [Fact]
    public async Task Without_the_fpl_list_we_use_the_names_we_saved()
    {
        await TestApi.AddMembersAsync(_database, 1, 2);
        _api.Fpl.League = [new(1, "X", "Y")];
        _api.Fpl.BrokenPath = "standings";

        var board = await ReadAsync<GameweekLeaderboardDto>("/api/gameweeks/5/leaderboard");

        Assert.False(board.IsSavedCopy);
        Assert.Equal(["Team 1", "Team 2"], board.Entries.Select(e => e.TeamName).Order());
    }

    [Fact]
    public async Task Special_names_arrive_as_they_are()
    {
        // The longest name FPL allows is 20 letters.
        string[] names = ["United", "United", "🦈🔥 FC", "نسور قرطاج", "WWWWWWWWWWWWWWWWWWWW", "O'Neil & <b>Sons</b>"];
        _api.Fpl.League = [.. names.Select((name, index) => new FakeTeam(index + 1, $"Manager {index + 1}", name))];
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 4, 5, 6, 7);
        // FPL sends an empty name, so the last one we know stays.
        _api.Fpl.League.Add(new FakeTeam(7, "", ""));

        var board = await ReadAsync<GameweekLeaderboardDto>("/api/gameweeks/5/leaderboard");

        Assert.Equal([.. names, "Team 7"], board.Entries.OrderBy(e => e.EntryId).Select(e => e.TeamName));
        Assert.Equal("Manager 7", board.Entries.Single(e => e.EntryId == 7).ManagerName);
    }

    // WHO IS IN

    [Fact]
    public async Task Everybody_sees_who_is_in_as_soon_as_it_is_saved()
    {
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 4);

        var before = await GetNextAsync();
        Assert.Equal(6, before.GameweekId);
        Assert.Equal(new DateTimeOffset(2026, 9, 8, 10, 0, 0, TimeSpan.Zero), before.Deadline);
        Assert.Empty(before.Teams);
        Assert.Null(before.ChangedAt);

        // Team 4 is marked first, but the list is in order of the names.
        await TickAsync(6, 4);
        Assert.Equal([4], (await GetNextAsync()).Teams.Select(t => t.EntryId));
        _api.Clock.Now += TimeSpan.FromMinutes(1);
        await TickAsync(6, 1, 3, 4);
        var after = await GetNextAsync();
        Assert.Equal(["Team 1", "Team 3", "Team 4"], after.Teams.Select(t => t.TeamName));
        Assert.Equal(_api.Clock.Now, after.ChangedAt);

        // Somebody is taken out again.
        await TickAsync(6, 1, 3);
        Assert.Equal([1, 3], (await GetNextAsync()).Teams.Select(t => t.EntryId));

        // A change in an older gameweek moves the time, not the list.
        _api.Clock.Now += TimeSpan.FromMinutes(1);
        await TickAsync(5, 2);
        var late = await GetNextAsync();
        Assert.Equal([1, 3], late.Teams.Select(t => t.EntryId));
        Assert.Equal(_api.Clock.Now, late.ChangedAt);

        // The deadline has passed, and FPL has not moved on yet.
        _api.Clock.Now = after.Deadline!.Value.AddMinutes(5);
        Assert.Equal(6, (await GetNextAsync()).GameweekId);
    }

    [Fact]
    public async Task After_the_last_gameweek_there_is_no_next_one()
    {
        await TestApi.AddMembersAsync(_database, 1);
        _api.Fpl.Current = 6;

        var next = await GetNextAsync();

        Assert.Null(next.GameweekId);
        Assert.Null(next.Deadline);
        Assert.Empty(next.Teams);
    }

    [Fact]
    public async Task Fifty_visitors_share_one_answer()
    {
        await TestApi.AddMembersAsync(_database, 1, 2);
        await TickAsync(6, 1);

        var answers = await Task.WhenAll(Enumerable.Range(0, 50).Select(_ => GetNextAsync()));

        Assert.All(answers, answer => Assert.Equal([1], answer.Teams.Select(t => t.EntryId)));
    }

    [Fact]
    public async Task A_team_that_joins_in_the_season_is_in_from_its_first_gameweek()
    {
        await TestApi.AddMembersAsync(_database, 1, 2, 3);
        _api.Fpl.Newcomers = [new(77, "Late Person", "Latecomers")];

        (await _visitor.PostAsJsonAsync("/api/members/join", new { entryId = 77 })).EnsureSuccessStatusCode();
        var member = (await _admin.GetFromJsonAsync<List<AdminMember>>("/api/admin/members"))!.Single(m => m.EntryId == 77);
        (await _admin.PostAsync($"/api/admin/members/{member.Id}/approve", null)).EnsureSuccessStatusCode();

        await TickAsync(6, 1, 77);
        Assert.Equal(["Latecomers", "Team 1"], (await GetNextAsync()).Teams.Select(t => t.TeamName));

        // The week before counts as 0, and says why.
        var row = (await ReadAsync<GameweekLeaderboardDto>("/api/gameweeks/5/leaderboard")).Entries.Single(e => e.EntryId == 77);
        Assert.Equal((0, "Latecomers"), (row.SharksPoints, row.TeamName));
        Assert.Contains("Joined in gameweek 6", row.Note);
    }
}

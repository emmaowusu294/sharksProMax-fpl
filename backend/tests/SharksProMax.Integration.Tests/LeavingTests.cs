using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Integration.Tests;

// Members who leave and come back. The main rule: the past never changes.
//
// August is gameweeks 1 to 3 and it is finished. September is 4 to 6.
// Manager 9 has the best score in every gameweek: 59, and 108 in gameweek 5.
public class LeavingTests : IAsyncLifetime
{
    private TestDatabase _database = null!;
    private TestApi _api = null!;
    private HttpClient _visitor = null!;
    private HttpClient _admin = null!;

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 4, 5, 6, 7, 8, 9);

        _api = new TestApi(_database);
        _visitor = _api.CreateSecureClient();
        _admin = await _api.CreateAdminClientAsync();
    }

    public async Task DisposeAsync()
    {
        await _api.DisposeAsync();
        await _database.DisposeAsync();
    }

    private async Task<T> GetAsync<T>(string path) => (await _visitor.GetFromJsonAsync<T>(path))!;

    private Task<PeriodLeaderboardDto> GetMonthAsync(string month) =>
        GetAsync<PeriodLeaderboardDto>($"/api/leaderboards/months/{month}");

    private Task<PeriodLeaderboardDto> GetSeasonAsync() =>
        GetAsync<PeriodLeaderboardDto>("/api/leaderboards/season");

    private Task<GameweekLeaderboardDto> GetBoardAsync(int gameweek) =>
        GetAsync<GameweekLeaderboardDto>($"/api/gameweeks/{gameweek}/leaderboard");

    private async Task<string> GetVersionAsync() =>
        (await GetAsync<JsonElement>("/api/seasons/facts-version")).GetProperty("version").GetString()!;

    private async Task<AdminMember> FindMemberAsync(int entryId = 9) =>
        (await _admin.GetFromJsonAsync<List<AdminMember>>("/api/admin/members"))!
            .Single(member => member.EntryId == entryId);

    private async Task<HttpResponseMessage> ChangeAsync(string action, int entryId = 9) =>
        await _admin.PostAsync($"/api/admin/members/{(await FindMemberAsync(entryId)).Id}/{action}", null);

    private async Task DoAsync(string action, int entryId = 9) =>
        (await ChangeAsync(action, entryId)).EnsureSuccessStatusCode();

    private async Task SaveAllAsync(int last = 5)
    {
        for (var gameweek = 1; gameweek <= last; gameweek++)
        {
            (await _admin.PostAsync($"/api/admin/results/{gameweek}", null)).EnsureSuccessStatusCode();
        }
    }

    private async Task TickAsync(int gameweek, params int[] entryIds)
    {
        var list = await _admin.GetFromJsonAsync<EntryList>($"/api/admin/entries/{gameweek}");
        var ids = list!.People.Where(person => entryIds.Contains(person.EntryId)).Select(person => person.Id);

        (await _admin.PutAsJsonAsync($"/api/admin/entries/{gameweek}",
            new { memberIds = ids, confirmLateChange = true })).EnsureSuccessStatusCode();
    }

    // Gameweek 6 is played and final, so September is over.
    private void FinishSeptember()
    {
        _api.Fpl.Current = 6;
        _api.Fpl.IsFinal = true;
        _api.Clock.Now = new DateTimeOffset(2026, 9, 12, 12, 0, 0, TimeSpan.Zero);
        ForgetFpl();
    }

    private void ForgetFpl() => ((MemoryCache)_api.Services.GetRequiredService<IMemoryCache>()).Clear();

    private static List<(int, int?, int?)> Rows(PeriodLeaderboardDto table) =>
        table.Entries.Select(row => (row.EntryId, row.Rank, row.SharksPoints)).ToList();

    private static List<(int, int?, int?, int?)> Rows(GameweekLeaderboardDto table) =>
        table.Entries.Select(row => (row.EntryId, row.Rank, row.EntrantRank, row.SharksPoints)).ToList();

    private async Task<string> GetMonthWinnersAsync()
    {
        var winners = await GetAsync<WinnersDto>("/api/seasons/winners");

        return string.Join(" ", winners.Months.Select(month =>
            $"{month.Name}:{string.Join("+", month.Winners.Select(team => team.EntryId))}:{month.Points}"));
    }

    [Theory]
    [InlineData("approve")]
    [InlineData("approve?startFresh=true")]
    public async Task Finished_months_and_gameweeks_stay_the_same(string comeBack)
    {
        await SaveAllAsync();
        await TickAsync(2, 3, 9);

        var august = Rows(await GetMonthAsync("august"));
        var weeks = new[] { Rows(await GetBoardAsync(1)), Rows(await GetBoardAsync(2)) };
        Assert.Equal((9, 1, 177), august[0]);
        Assert.Equal("August:9:177", await GetMonthWinnersAsync());

        async Task CheckPastAsync(bool hasLeft)
        {
            var month = await GetMonthAsync("august");
            Assert.Equal(august, Rows(month));
            Assert.True(month.IsMonthFinal);
            Assert.All(month.Entries, row => Assert.Equal(hasLeft && row.EntryId == 9, row.HasLeft));

            Assert.Equal(weeks[0], Rows(await GetBoardAsync(1)));
            Assert.Equal(weeks[1], Rows(await GetBoardAsync(2)));
            Assert.Equal([9], (await GetBoardAsync(2)).Winners);
            Assert.Equal("August:9:177", await GetMonthWinnersAsync());
        }

        await DoAsync("remove");
        await CheckPastAsync(hasLeft: true);
        Assert.Equal(8, (await GetMonthAsync("september")).Entries.Count);
        Assert.Equal(8, (await GetSeasonAsync()).Entries.Count);

        await DoAsync(comeBack);
        await CheckPastAsync(hasLeft: false);

        // And the past is also there when FPL is down.
        _api.BreakFpl();
        Assert.Equal(august, Rows(await GetMonthAsync("august")));
        Assert.Equal("August:9:177", await GetMonthWinnersAsync());
    }

    [Fact]
    public async Task Start_fresh_shows_the_same_everywhere()
    {
        await SaveAllAsync();
        await DoAsync("remove");
        await DoAsync("approve?startFresh=true");

        var season = (await GetSeasonAsync()).Entries.Single(row => row.EntryId == 9);
        var september = (await GetMonthAsync("september")).Entries.Single(row => row.EntryId == 9);
        var member = await GetAsync<MemberDto>("/api/members/9");

        Assert.Equal((0, 0, 0), (season.SharksPoints, september.SharksPoints, member.SeasonPoints));
        Assert.Equal(season.Rank, member.SeasonRank);

        // The page of the member shows the same old scores as the tables of
        // those gameweeks, and says why they do not count.
        Assert.Equal([59, 59, 59, 59, 108], member.Weeks.Select(week => week.SharksPoints));
        Assert.All(member.Weeks, week => Assert.Contains("new start in gameweek 6", week.Note));
        Assert.Equal(108, (await GetBoardAsync(5)).Entries.Single(row => row.EntryId == 9).SharksPoints);
    }

    [Fact]
    public async Task The_admin_page_knows_who_was_started_fresh()
    {
        await SaveAllAsync();
        async Task<(int?, bool)> ReadAsync(int entryId) =>
            await FindMemberAsync(entryId) is var member ? (member.CountsFrom, member.StartedFresh) : default;

        Assert.Equal((1, false), await ReadAsync(9));
        await DoAsync("remove");
        Assert.Equal((1, false), await ReadAsync(9));

        // From now on Restore cannot bring the old weeks back.
        await DoAsync("approve?startFresh=true");
        await DoAsync("remove");
        Assert.Equal((6, true), await ReadAsync(9));
        await DoAsync("approve");
        Assert.Equal((6, true), await ReadAsync(9));
        Assert.Equal(0, (await GetSeasonAsync()).Entries.Single(row => row.EntryId == 9).SharksPoints);

        // Someone who only joined late was never started fresh.
        _api.Fpl.League.Add(new FakeTeam(20, "Manager 20", "Team 20"));
        ForgetFpl();
        (await _visitor.PostAsJsonAsync("/api/members/join", new { entryId = 20 })).EnsureSuccessStatusCode();
        Assert.Equal((null, false), await ReadAsync(20));
        await DoAsync("approve", 20);
        Assert.Equal((6, false), await ReadAsync(20));

        // It is the same when FPL is down.
        _api.BreakFpl();
        Assert.Equal((6, true), await ReadAsync(9));

        // In a later season every gameweek counts again.
        await using var context = _database.Open();
        await context.SharksParticipants.ExecuteUpdateAsync(
            set => set.SetProperty(member => member.JoinedSeason, "2025/26"));
        Assert.Equal((1, false), await ReadAsync(9));
    }

    [Fact]
    public async Task Restore_counts_the_weeks_away_but_not_in_a_month_that_ended_without_them()
    {
        await SaveAllAsync();
        await DoAsync("remove");
        FinishSeptember();
        await SaveAllAsync(6);

        var september = Rows(await GetMonthAsync("september"));
        var winners = await GetMonthWinnersAsync();
        Assert.Equal(8, september.Count);

        await DoAsync("approve");

        Assert.Equal(september, Rows(await GetMonthAsync("september")));
        Assert.Equal(winners, await GetMonthWinnersAsync());

        // Gameweek 6 counts in the season, with their real points.
        var six = (await GetBoardAsync(6)).Entries.Single(row => row.EntryId == 9).SharksPoints!.Value;
        var season = (await GetSeasonAsync()).Entries.Single(row => row.EntryId == 9);
        Assert.True(six > 0);
        Assert.Equal(4 * 59 + 108 + six, season.SharksPoints);
        Assert.Equal(season.SharksPoints, (await GetAsync<MemberDto>("/api/members/9")).SeasonPoints);

        // Nobody has to save it by hand.
        var status = await _admin.GetFromJsonAsync<List<SavedGameweek>>("/api/admin/results");
        Assert.All(status!, week => Assert.Equal(0, week.Missing));

        // A correction by FPL does not put them into September either.
        _api.Fpl.HasLiveTeams = _api.Fpl.AddsUp = true;
        ForgetFpl();
        (await _admin.PostAsync("/api/admin/results/6/again", null)).EnsureSuccessStatusCode();
        Assert.Equal(
            september.Select(row => row.Item1).Order(),
            Rows(await GetMonthAsync("september")).Select(row => row.Item1).Order());
    }

    [Fact]
    public async Task Away_and_back_in_the_same_month_counts_everything()
    {
        _api.Fpl.Current = 4;
        await SaveAllAsync(4);
        await DoAsync("remove");

        // Gameweek 5 is saved while they are away.
        _api.Fpl.Current = 5;
        ForgetFpl();
        await SaveAllAsync();
        await DoAsync("approve");
        FinishSeptember();

        var before = Rows(await GetMonthAsync("september"));
        await SaveAllAsync(6);

        Assert.Equal(before, Rows(await GetMonthAsync("september")));
        Assert.Equal((9, 1), (before[0].Item1, before[0].Item2));
        Assert.Contains($"September:9:{before[0].Item3}", await GetMonthWinnersAsync());
    }

    [Fact]
    public async Task Starting_fresh_twice_does_not_bring_old_points_into_a_finished_month()
    {
        await SaveAllAsync();
        await DoAsync("remove");
        await DoAsync("approve?startFresh=true"); // counts from gameweek 6
        FinishSeptember();
        await SaveAllAsync(6);

        var september = Rows(await GetMonthAsync("september"));
        var six = (await GetBoardAsync(6)).Entries.Single(row => row.EntryId == 9).SharksPoints;
        Assert.Contains(september, row => row.Item1 == 9 && row.Item3 == six);

        await DoAsync("remove");
        Assert.Equal(september, Rows(await GetMonthAsync("september")));
        await DoAsync("approve?startFresh=true");
        Assert.Equal(september, Rows(await GetMonthAsync("september")));
    }

    [Fact]
    public async Task Leaving_in_the_middle_of_a_gameweek_keeps_the_win_of_that_week()
    {
        _api.Fpl.IsFinal = false;
        await TickAsync(5, 3, 9);
        await DoAsync("remove");

        var live = await GetBoardAsync(5);
        var row = live.Entries.Single(entry => entry.EntryId == 9);
        Assert.Equal([9], live.Winners);
        Assert.Equal((true, 1, 1), (row.HasLeft, row.Rank, row.EntrantRank));
        Assert.DoesNotContain((await GetSeasonAsync()).Entries, entry => entry.EntryId == 9);

        _api.Fpl.IsFinal = true;
        ForgetFpl();
        await SaveAllAsync();

        var final = await GetBoardAsync(5);
        Assert.True(final.WinnerIsFinal);
        Assert.Equal([9], final.Winners);
        Assert.Equal(108, final.Entries.Single(entry => entry.EntryId == 9).SharksPoints);

        // They were not a member at the end of September.
        FinishSeptember();
        await SaveAllAsync(6);
        Assert.DoesNotContain((await GetMonthAsync("september")).Entries, entry => entry.EntryId == 9);
        Assert.Contains((await GetMonthAsync("august")).Entries, entry => entry is { EntryId: 9, HasLeft: true });
    }

    [Fact]
    public async Task Restore_also_works_while_fpl_has_a_problem()
    {
        await SaveAllAsync();
        await DoAsync("remove");
        FinishSeptember();
        await SaveAllAsync(6);
        var september = Rows(await GetMonthAsync("september"));

        // Without the pitch we cannot save the score, but FPL still tells it.
        _api.Fpl.BrokenPath = "/entry/9/event/6/";
        await DoAsync("approve");

        var season = (await GetSeasonAsync()).Entries.Single(row => row.EntryId == 9).SharksPoints;
        Assert.True(season > 4 * 59 + 108);
        Assert.Equal(september, Rows(await GetMonthAsync("september")));
        Assert.True(_api.Services.GetRequiredService<SaveReminder>().Take());

        // Later the automatic save does it, and nothing changes.
        _api.Fpl.BrokenPath = null;
        ForgetFpl();
        await SaveAllAsync(6);
        Assert.Equal(season, (await GetSeasonAsync()).Entries.Single(row => row.EntryId == 9).SharksPoints);
        Assert.Equal(september, Rows(await GetMonthAsync("september")));
    }

    [Fact]
    public async Task Nobody_is_removed_before_a_finished_gameweek_is_saved()
    {
        // FPL does not give the score of somebody else.
        _api.Fpl.BrokenPath = "/entry/3/";
        Assert.Equal(HttpStatusCode.Conflict, (await ChangeAsync("remove")).StatusCode);
        Assert.Equal("approved", (await FindMemberAsync()).Status);

        _api.Fpl.BrokenPath = null;
        ForgetFpl();
        _api.Clock.Now += TimeSpan.FromMinutes(5);
        await DoAsync("remove");

        // August was not saved yet, and still they are in it.
        Assert.Contains((await GetMonthAsync("august")).Entries, row => row is { EntryId: 9, HasLeft: true });
    }

    [Fact]
    public async Task The_admin_sees_who_left_the_fpl_league()
    {
        Assert.False((await FindMemberAsync()).HasLeftFplLeague);

        _api.Fpl.League.RemoveAll(team => team.Id == 9);
        _api.Fpl.NotInLeague.Add(9);
        ForgetFpl();

        Assert.True((await FindMemberAsync()).HasLeftFplLeague);
        Assert.False((await FindMemberAsync(8)).HasLeftFplLeague);

        // Nobody is removed automatically.
        Assert.Equal("approved", (await FindMemberAsync()).Status);
        Assert.Contains((await GetSeasonAsync()).Entries, row => row.EntryId == 9);
    }

    [Theory]
    [InlineData("incomplete")]
    [InlineData("empty")]
    [InlineData("no answer about the team")]
    [InlineData("the team is gone")]
    [InlineData("no list")]
    [InlineData("down")]
    public async Task A_problem_at_fpl_never_gives_a_warning(string problem)
    {
        switch (problem)
        {
            // The list has half of the teams. Most of them are still in our
            // league, so we do not trust it, also not for the one who left.
            case "incomplete": _api.Fpl.League.RemoveAll(team => team.Id > 4); _api.Fpl.NotInLeague.Add(9); break;
            case "empty": _api.Fpl.League.Clear(); _api.Fpl.NotInLeague.UnionWith([1, 2, 3, 4, 5, 6, 7, 8, 9]); break;
            case "no answer about the team":
                _api.Fpl.League.RemoveAll(team => team.Id == 9);
                _api.Fpl.NotInLeague.Add(9);
                _api.Fpl.BrokenPath = "/entry/9/";
                break;
            case "the team is gone":
                _api.Fpl.League.RemoveAll(team => team.Id == 9);
                _api.Fpl.MissingPath = "/entry/9/";
                break;
            case "no list": _api.Fpl.NotInLeague.Add(9); _api.Fpl.BrokenPath = "standings"; break;
            default: _api.BreakFpl(); break;
        }

        var members = await _admin.GetFromJsonAsync<List<AdminMember>>("/api/admin/members");
        Assert.Equal(9, members!.Count);
        Assert.All(members, member => Assert.False(member.HasLeftFplLeague));
    }

    [Fact]
    public async Task Refuse_answers_a_request_and_they_can_ask_again()
    {
        async Task AskAsync(int entryId) =>
            (await _visitor.PostAsJsonAsync("/api/members/join", new { entryId })).EnsureSuccessStatusCode();

        // Somebody new.
        _api.Fpl.League.Add(new FakeTeam(20, "Manager 20", "Team 20"));
        await AskAsync(20);
        var id = (await FindMemberAsync(20)).Id;
        await DoAsync("refuse", 20);
        Assert.DoesNotContain(
            (await _admin.GetFromJsonAsync<List<AdminMember>>("/api/admin/members"))!, member => member.EntryId == 20);
        Assert.Equal(HttpStatusCode.NotFound, (await _admin.PostAsync($"/api/admin/members/{id}/refuse", null)).StatusCode);

        await AskAsync(20);
        Assert.Equal("pending", (await FindMemberAsync(20)).Status);

        // A member from before goes back to the removed ones, with everything.
        await DoAsync("remove");
        await AskAsync(9);
        await DoAsync("refuse");
        var old = await FindMemberAsync();
        Assert.Equal(("removed", 1), (old.Status, old.JoinedGameweek));
        Assert.NotNull(old.RemovedAt);
        await AskAsync(9);
        await DoAsync("approve");
        Assert.Contains((await GetSeasonAsync()).Entries, row => row.EntryId == 9);

        // A member cannot be refused, and a visitor cannot refuse anybody.
        Assert.Equal(HttpStatusCode.Conflict, (await ChangeAsync("refuse")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await _visitor.PostAsync($"/api/admin/members/{old.Id}/refuse", null)).StatusCode);
    }

    [Fact]
    public async Task Every_change_gives_a_new_version_and_a_new_list_at_once()
    {
        await SaveAllAsync();
        var seen = new List<string> { await GetVersionAsync() };
        Assert.Equal(seen[0], await GetVersionAsync());

        async Task CheckNewAsync()
        {
            var version = await GetVersionAsync();
            Assert.DoesNotContain(version, seen);
            seen.Add(version);
        }

        await TickAsync(6, 3, 9);
        await CheckNewAsync();
        Assert.Equal(2, (await GetAsync<NextEntries>("/api/gameweeks/next/entries")).Teams.Count);

        await DoAsync("remove");
        await CheckNewAsync();
        Assert.Equal([3], (await GetAsync<NextEntries>("/api/gameweeks/next/entries")).Teams.Select(team => team.EntryId));

        await DoAsync("approve");
        await CheckNewAsync();
        await DoAsync("remove");
        await CheckNewAsync();
        await DoAsync("approve?startFresh=true");
        await CheckNewAsync();
    }

    [Fact]
    public async Task An_old_season_does_not_change_when_someone_starts_fresh_later()
    {
        await SaveAllAsync();

        async Task<string> TopAsync() => string.Join(" ",
            (await GetAsync<WinnersDto>("/api/seasons/winners?season=2025/26")).Months
                .Select(month => $"{month.Name}:{month.Winners[0].EntryId}:{month.Points}"));

        await using (var context = _database.Open())
        {
            await context.GameweekResults.ExecuteUpdateAsync(set => set.SetProperty(result => result.Season, "2025/26"));
        }

        await SaveAllAsync(); // the new season

        var before = await TopAsync();
        Assert.Contains("August:9:177", before);
        await DoAsync("remove");
        await DoAsync("approve?startFresh=true");
        Assert.Equal(before, await TopAsync());
    }
}

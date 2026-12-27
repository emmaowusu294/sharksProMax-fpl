using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Integration.Tests;

// These tests use the local sharks_dev database.
// Gameweek 5 scores in FakeFpl, after our deductions:
// 1: 87, 2: 47, 3: 102, 4: 103, 5: 100, 6: 105, 7: 106, 8: 107, 9: 108
public class MemberAndResultTests : IAsyncLifetime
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

    private async Task<GameweekLeaderboardDto> GetBoardAsync(int gameweek = 5) =>
        (await _visitor.GetFromJsonAsync<GameweekLeaderboardDto>($"/api/gameweeks/{gameweek}/leaderboard"))!;

    private async Task<HttpResponseMessage> SaveEntriesAsync(int gameweek, bool confirm, params int[] entryIds)
    {
        var list = await _admin.GetFromJsonAsync<EntryList>($"/api/admin/entries/{gameweek}");
        var ids = list!.People.Where(p => entryIds.Contains(p.EntryId)).Select(p => p.Id).ToList();

        Assert.Equal(entryIds.Length, ids.Count);

        return await _admin.PutAsJsonAsync($"/api/admin/entries/{gameweek}",
            new { memberIds = ids, confirmLateChange = confirm });
    }

    private async Task<(int Gameweek, int Saved, int Missing)> SaveResultsAsync(int gameweek)
    {
        var response = await _admin.PostAsync($"/api/admin/results/{gameweek}", null);
        response.EnsureSuccessStatusCode();

        var saved = (await response.Content.ReadFromJsonAsync<SavedGameweek>())!;

        return (saved.GameweekId, saved.Saved, saved.Missing);
    }

    private async Task<AdminMember> FindMemberAsync(int entryId) =>
        (await _admin.GetFromJsonAsync<List<AdminMember>>("/api/admin/members"))!
            .Single(member => member.EntryId == entryId);

    // SCORES

    [Fact]
    public async Task Leaderboard_uses_our_rules_and_shows_each_deduction()
    {
        var board = await GetBoardAsync();
        LeaderboardEntryDto Get(int id) => board.Entries.Single(e => e.EntryId == id);

        Assert.False(board.IsProvisional);
        Assert.False(board.IsSavedCopy);

        // 100 FPL points - 4 transfers - 9 for the tripled vice-captain.
        Assert.Equal((100, 4, 9, 0, 87),
            (Get(1).FplPoints, Get(1).TransferCost, Get(1).TripleCaptainExtra, Get(1).BenchBoostPoints, Get(1).SharksPoints));

        // 101 FPL points - bench of 12 + 13 + 14 + 15 = 54.
        Assert.Equal((101, 0, 0, 54, 47),
            (Get(2).FplPoints, Get(2).TransferCost, Get(2).TripleCaptainExtra, Get(2).BenchBoostPoints, Get(2).SharksPoints));

        Assert.Equal(102, Get(3).SharksPoints); // Wildcard
        Assert.Equal(103, Get(4).SharksPoints); // Free Hit
        Assert.Equal(100, Get(5).SharksPoints); // 104 - 4
        Assert.Equal([9, 8, 7, 6, 4, 3, 5, 1, 2], board.Entries.Select(e => e.EntryId));

        // Picks only for the two managers who need them.
        Assert.Equal(2, _api.Fpl.CountCalls("/picks/"));
        Assert.Equal(1, _api.Fpl.CountCalls("/live/"));
        Assert.InRange(_api.Fpl.MostAtOnce, 2, 4);
    }

    [Fact]
    public async Task Missing_picks_leave_that_score_empty_and_provisional()
    {
        _api.Fpl.BrokenPath = "/entry/1/event/5/picks/";

        var last = (await GetBoardAsync()).Entries[^1];

        Assert.Equal((1, 100), (last.EntryId, last.FplPoints));
        Assert.Null(last.SharksPoints);
        Assert.Null(last.Rank);
        Assert.True(last.IsProvisional);
        Assert.False(last.HasLeft);
    }

    // WEEKLY ENTRIES

    [Fact]
    public async Task Top_scorer_who_is_not_in_does_not_win()
    {
        (await SaveEntriesAsync(5, true, 3, 4, 5)).EnsureSuccessStatusCode();

        var board = await GetBoardAsync();
        var top = board.Entries[0];
        var winner = board.Entries.Single(e => e.EntryId == 4);

        Assert.Equal((9, 1, false), (top.EntryId, top.Rank, top.IsIn));
        Assert.Null(top.EntrantRank);

        Assert.Equal([4], board.Winners);
        Assert.True(board.WinnerIsFinal);
        Assert.Equal((5, 1), (winner.Rank, winner.EntrantRank));
    }

    [Fact]
    public async Task Tied_entrants_share_the_win()
    {
        _api.Fpl.Points[6] = 106; // the same as manager 7
        (await SaveEntriesAsync(5, true, 5, 6, 7)).EnsureSuccessStatusCode();

        var board = await GetBoardAsync();

        Assert.Equal([6, 7], board.Winners.Order());
        Assert.Equal(3, board.Entries.Single(e => e.EntryId == 5).EntrantRank);
    }

    [Fact]
    public async Task No_entries_means_no_winner()
    {
        var board = await GetBoardAsync();

        Assert.False(board.HasEntries);
        Assert.False(board.WinnerIsFinal);
        Assert.Empty(board.Winners);
        Assert.Equal(9, board.Entries.Count);
    }

    [Fact]
    public async Task Winner_is_only_leading_until_fpl_says_final()
    {
        _api.Fpl.IsFinal = false;
        (await SaveEntriesAsync(5, true, 3, 4)).EnsureSuccessStatusCode();

        var board = await GetBoardAsync();

        Assert.Equal([4], board.Winners);
        Assert.False(board.WinnerIsFinal);
        Assert.True(board.IsProvisional);
    }

    [Fact]
    public async Task Nobody_leads_while_everyone_has_zero()
    {
        _api.Fpl.IsFinal = false;
        _api.Fpl.Points[6] = 0;
        _api.Fpl.Points[7] = 0;
        (await SaveEntriesAsync(5, true, 6, 7)).EnsureSuccessStatusCode();

        Assert.Empty((await GetBoardAsync()).Winners);
    }

    [Fact]
    public async Task Changes_after_the_deadline_need_a_yes_and_are_recorded()
    {
        // Gameweek 6 has not started, so no question is asked.
        (await SaveEntriesAsync(6, false, 1, 2)).EnsureSuccessStatusCode();
        var list = await _admin.GetFromJsonAsync<EntryList>("/api/admin/entries/6");
        Assert.False(list!.IsAfterDeadline);
        Assert.Null(list.LastLateChangeAt);

        _api.Clock.Now = list.Deadline.AddMinutes(1);

        // Saving the same list again is not a change.
        Assert.Equal(HttpStatusCode.OK, (await SaveEntriesAsync(6, false, 1, 2)).StatusCode);

        // Taking 2 out and putting 3 in needs a yes.
        Assert.Equal(HttpStatusCode.Conflict, (await SaveEntriesAsync(6, false, 1, 3)).StatusCode);
        list = await _admin.GetFromJsonAsync<EntryList>("/api/admin/entries/6");
        Assert.Equal([1, 2], list!.People.Where(p => p.IsIn).Select(p => p.EntryId));

        Assert.Equal(HttpStatusCode.OK, (await SaveEntriesAsync(6, true, 1, 3)).StatusCode);
        list = await _admin.GetFromJsonAsync<EntryList>("/api/admin/entries/6");
        Assert.Equal([1, 3], list!.People.Where(p => p.IsIn).Select(p => p.EntryId));
        Assert.Equal(_api.Clock.Now, list.LastLateChangeAt);

        // The time is recorded for both, and not for manager 1.
        await using var context = _database.Open();
        var rows = await context.GameweekEntries.Include(e => e.Participant)
            .ToDictionaryAsync(e => e.Participant.FplEntryId);
        Assert.Null(rows[1].ChangedLateAt);
        Assert.Equal(_api.Clock.Now, rows[2].ChangedLateAt);
        Assert.Equal(_api.Clock.Now, rows[2].RemovedAt);
        Assert.Equal(_api.Clock.Now, rows[3].ChangedLateAt);
    }

    [Fact]
    public async Task Ticking_someone_again_never_makes_a_second_entry()
    {
        (await SaveEntriesAsync(6, false, 1)).EnsureSuccessStatusCode();
        (await SaveEntriesAsync(6, false)).EnsureSuccessStatusCode();
        (await SaveEntriesAsync(6, false, 1)).EnsureSuccessStatusCode();

        await using var context = _database.Open();
        Assert.Null((await context.GameweekEntries.SingleAsync()).RemovedAt);
    }

    [Fact]
    public async Task Unknown_people_and_bad_gameweeks_are_refused()
    {
        var stranger = new { memberIds = new[] { Guid.NewGuid() }, confirmLateChange = true };

        Assert.Equal(HttpStatusCode.BadRequest,
            (await _admin.PutAsJsonAsync("/api/admin/entries/5", stranger)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest,
            (await _admin.PutAsJsonAsync("/api/admin/entries/5", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await _admin.GetAsync("/api/admin/entries/39")).StatusCode);
    }

    // MEMBERS

    [Fact]
    public async Task Joining_needs_approval_and_earlier_weeks_count_as_zero()
    {
        await using (var context = _database.Open())
        {
            await context.SharksParticipants.Where(p => p.FplEntryId == 9).ExecuteDeleteAsync();
        }

        async Task<HttpStatusCode> Join(int entryId) =>
            (await _visitor.PostAsJsonAsync("/api/members/join", new { entryId })).StatusCode;

        Assert.Equal(HttpStatusCode.NotFound, await Join(12345)); // not in our league
        Assert.Equal(HttpStatusCode.Conflict, await Join(1));     // already a member
        Assert.Equal(HttpStatusCode.OK, await Join(9));
        Assert.Equal(HttpStatusCode.OK, await Join(9));           // asking twice is fine

        // Waiting people are not shown anywhere.
        Assert.Equal(8, (await GetBoardAsync()).Entries.Count);
        Assert.Equal(HttpStatusCode.NotFound, (await _visitor.GetAsync("/api/members/9")).StatusCode);

        var member = await FindMemberAsync(9);
        Assert.Equal(("pending", "Manager 9"), (member.Status, member.ManagerName));
        (await _admin.PostAsync($"/api/admin/members/{member.Id}/approve", null)).EnsureSuccessStatusCode();
        Assert.Equal(6, (await FindMemberAsync(9)).JoinedGameweek);

        // Manager 9 had the best FPL score, but was not a member yet.
        var row = (await GetBoardAsync()).Entries.Single(e => e.EntryId == 9);
        Assert.Equal((0, "Joined in gameweek 6. This week counts as 0."), (row.SharksPoints, row.Note));

        var season = await _visitor.GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/season");
        var total = season!.Entries.Single(e => e.EntryId == 9);
        Assert.Equal((0, "Gameweeks 1 to 5 count as 0 (joined later)"), (total.SharksPoints, total.Note));

        // They cannot be ticked for a week before they joined.
        var list = await _admin.GetFromJsonAsync<EntryList>("/api/admin/entries/5");
        Assert.DoesNotContain(list!.People, person => person.EntryId == 9);
    }

    [Fact]
    public async Task Removing_a_member_keeps_their_old_win_but_not_their_next_entry()
    {
        (await SaveEntriesAsync(5, true, 3, 9)).EnsureSuccessStatusCode();
        (await SaveEntriesAsync(6, false, 3, 9)).EnsureSuccessStatusCode();

        var member = await FindMemberAsync(9);
        (await _admin.PostAsync($"/api/admin/members/{member.Id}/remove", null)).EnsureSuccessStatusCode();

        var board = await GetBoardAsync();
        var row = board.Entries.Single(e => e.EntryId == 9);
        Assert.Equal([9], board.Winners);
        Assert.True(row.HasLeft);

        // The table of that week stays as it was.
        Assert.Equal(1, row.Rank);
        Assert.Equal(2, board.Entries.Single(e => e.EntryId == 8).Rank);

        var next = await _admin.GetFromJsonAsync<EntryList>("/api/admin/entries/6");
        Assert.Equal([3], next!.People.Where(p => p.IsIn).Select(p => p.EntryId));

        var season = await _visitor.GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/season");
        Assert.DoesNotContain(season!.Entries, e => e.EntryId == 9);
    }

    // Manager 9 wins gameweek 5, gets removed, and comes back.
    private async Task RemoveAndBringBackAsync(string choice)
    {
        (await SaveEntriesAsync(5, true, 3, 9)).EnsureSuccessStatusCode();

        var member = await FindMemberAsync(9);
        (await _admin.PostAsync($"/api/admin/members/{member.Id}/remove", null)).EnsureSuccessStatusCode();
        Assert.Equal("removed", (await FindMemberAsync(9)).Status);

        (await _admin.PostAsync($"/api/admin/members/{member.Id}/approve{choice}", null)).EnsureSuccessStatusCode();
        Assert.Equal("approved", (await FindMemberAsync(9)).Status);
    }

    private async Task<PeriodEntryDto> GetSeasonRowAsync(int entryId) =>
        (await _visitor.GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/season"))!
            .Entries.Single(row => row.EntryId == entryId);

    [Theory]
    [InlineData("")] // Restore is the default
    [InlineData("?startFresh=false")]
    public async Task Restore_keeps_the_first_gameweek_and_old_scores(string choice)
    {
        await RemoveAndBringBackAsync(choice);

        Assert.Equal(1, (await FindMemberAsync(9)).JoinedGameweek);

        var season = await GetSeasonRowAsync(9);
        Assert.Equal((1, 4 * 59 + 108), (season.Rank, season.SharksPoints));
        Assert.Null(season.Note);
        Assert.Equal([9], (await GetBoardAsync()).Winners);
    }

    [Fact]
    public async Task Start_fresh_counts_from_the_next_deadline_but_keeps_an_old_win()
    {
        await RemoveAndBringBackAsync("?startFresh=true");

        Assert.Equal(6, (await FindMemberAsync(9)).JoinedGameweek);

        var season = await GetSeasonRowAsync(9);
        Assert.Equal((0, "Gameweeks 1 to 5 count as 0 (joined later)"), (season.SharksPoints, season.Note));

        // They were in for gameweek 5 and won it. That stays true.
        var board = await GetBoardAsync();
        Assert.Equal([9], board.Winners);
        Assert.Equal(108, board.Entries.Single(row => row.EntryId == 9).SharksPoints);

        // They were not in for gameweek 4, but its table does not change either.
        Assert.Equal(59, (await GetBoardAsync(4)).Entries.Single(row => row.EntryId == 9).SharksPoints);

        // The win is saved too, so it also stays when FPL is down.
        Assert.Equal((5, 9, 0), await SaveResultsAsync(5));
        _api.BreakFpl();
        Assert.Equal([9], (await GetBoardAsync()).Winners);

        // From the next deadline they can be ticked again.
        _api.Fpl.IsDown = false;
        _api.Clock.Now += TimeSpan.FromSeconds(31);
        (await SaveEntriesAsync(6, false, 9)).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Asking_to_join_again_still_lets_the_admin_restore()
    {
        var member = await FindMemberAsync(9);
        (await _admin.PostAsync($"/api/admin/members/{member.Id}/remove", null)).EnsureSuccessStatusCode();
        (await _visitor.PostAsJsonAsync("/api/members/join", new { entryId = 9 })).EnsureSuccessStatusCode();

        // The first gameweek is remembered, so the page can offer the choice.
        member = await FindMemberAsync(9);
        Assert.Equal(("pending", 1), (member.Status, member.JoinedGameweek));

        (await _admin.PostAsync($"/api/admin/members/{member.Id}/approve", null)).EnsureSuccessStatusCode();
        Assert.Equal(1, (await FindMemberAsync(9)).JoinedGameweek);
    }

    // MONTH, SEASON AND MEMBER PAGE

    [Fact]
    public async Task Month_and_season_add_up_the_right_weeks()
    {
        // Manager 9: 59 in gameweeks 1 to 4, then 108.
        var season = await _visitor.GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/season");
        Assert.Equal((1, 5, "2026/27"), (season!.FirstGameweek, season.LastGameweek, season.Title));
        Assert.Equal(["August", "September"], season.Months);
        Assert.Equal((9, 4 * 59 + 108), (season.Entries[0].EntryId, season.Entries[0].SharksPoints));

        // Manager 8 had no FPL team in gameweeks 1 and 2.
        var late = season.Entries.Single(e => e.EntryId == 8);
        Assert.Equal((2 * 58 + 107, "Gameweeks 1 to 2 count as 0 (joined later)"), (late.SharksPoints, late.Note));

        // September is gameweeks 4 to 6, and 6 has not started.
        var month = await _visitor.GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/months/september");
        Assert.Equal((4, 5), (month!.FirstGameweek, month.LastGameweek));
        Assert.Equal(59 + 108, month.Entries[0].SharksPoints);

        // The flyer for the month waits for its last gameweek.
        Assert.False(month.IsMonthFinal);
        Assert.False(season.IsMonthFinal);
        var august = await _visitor.GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/months/august");
        Assert.True(august!.IsMonthFinal);

        Assert.Equal(HttpStatusCode.NotFound,
            (await _visitor.GetAsync("/api/leaderboards/months/nonsense")).StatusCode);
    }

    [Fact]
    public async Task Member_page_shows_rank_movement_captain_and_chip()
    {
        var member = await _visitor.GetFromJsonAsync<MemberDto>("/api/members/1");
        var week = member!.Weeks[^1];

        Assert.Equal([1, 2, 3, 4, 5], member.Weeks.Select(w => w.GameweekId));
        Assert.Equal(("3xc", "Player 9", 87), (week.ChipUsed, week.CaptainName, week.SharksPoints));
        Assert.Equal(4 * 51 + 87, member.SeasonPoints);

        // After week 1, only manager 8 (with 0) is below manager 1.
        Assert.Equal(8, member.Weeks[0].SeasonRank);
        Assert.Null(member.Weeks[0].RankChange);

        // After week 5: 1 has 291, 8 has 223 and 2 has 255.
        Assert.Equal(7, week.SeasonRank);
        Assert.Equal(member.Weeks[3].SeasonRank - 7, week.RankChange);
    }

    // SAVED RESULTS

    [Fact]
    public async Task Fpl_down_shows_saved_results_with_their_time()
    {
        (await SaveEntriesAsync(5, true, 3, 4)).EnsureSuccessStatusCode();

        for (var gameweek = 1; gameweek <= 5; gameweek++)
        {
            Assert.Equal((gameweek, 9, 0), await SaveResultsAsync(gameweek));
        }

        var before = await GetBoardAsync();
        var savedAt = _api.Clock.Now;

        _api.Clock.Now += TimeSpan.FromHours(3);
        _api.BreakFpl();

        var board = await _visitor.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard");
        Assert.True(board!.IsSavedCopy);
        Assert.Equal(savedAt, board.LastUpdated);
        Assert.Equal((5, true), (board.GameweekId, board.WinnerIsFinal));
        Assert.Equal([4], board.Winners);
        Assert.Equal(
            before.Entries.Select(e => (e.EntryId, e.SharksPoints, e.Rank)),
            board.Entries.Select(e => (e.EntryId, e.SharksPoints, e.Rank)));

        var season = await _visitor.GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/season");
        Assert.True(season!.IsSavedCopy);
        Assert.Equal(4 * 59 + 108, season.Entries[0].SharksPoints);

        var month = await _visitor.GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/months/August");
        Assert.Equal((1, 3), (month!.FirstGameweek, month.LastGameweek));
        // We may have missed a gameweek of the month, so we do not promise it.
        Assert.False(month.IsMonthFinal);

        var member = await _visitor.GetFromJsonAsync<MemberDto>("/api/members/2");
        Assert.True(member!.IsSavedCopy);
        Assert.Equal("Player 8", member.Weeks[^1].CaptainName);
    }

    [Fact]
    public async Task Fpl_stops_in_the_middle_and_visitors_still_see_the_last_saved_week()
    {
        await SaveResultsAsync(4);

        // Gameweek 5 is live, and FPL answers nothing about any manager.
        _api.Fpl.IsFinal = false;
        _api.Fpl.BrokenPath = "/history/";
        ((Microsoft.Extensions.Caching.Memory.MemoryCache)_api.Services
            .GetService(typeof(Microsoft.Extensions.Caching.Memory.IMemoryCache))!).Clear();

        var board = await _visitor.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard");

        Assert.Equal((4, true), (board!.GameweekId, board.IsSavedCopy));

        // We gave up quickly instead of trying all 9 managers.
        Assert.InRange(_api.Fpl.CountCalls("/history/"), 1, 9 + 6);
    }

    [Fact]
    public async Task Fpl_down_with_nothing_saved_gives_a_friendly_error()
    {
        _api.BreakFpl();

        var response = await _visitor.GetAsync("/api/gameweeks/leaderboard");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }

    [Fact]
    public async Task Saving_never_guesses_and_never_changes_what_is_saved()
    {
        // One manager's picks are missing, so only that one is left out.
        _api.Fpl.BrokenPath = "/entry/1/event/5/picks/";
        Assert.Equal((5, 8, 1), await SaveResultsAsync(5));

        var status = await _admin.GetFromJsonAsync<List<SavedGameweek>>("/api/admin/results");
        Assert.Equal((8, 1), status!.Where(g => g.GameweekId == 5).Select(g => (g.Saved, g.Missing)).Single());

        // Next time it works, and the other 8 are not saved again.
        _api.Fpl.BrokenPath = null;
        Assert.Equal((5, 9, 0), await SaveResultsAsync(5));
        Assert.Equal((5, 9, 0), await SaveResultsAsync(5));

        await using var context = _database.Open();
        Assert.Equal(9, await context.GameweekResults.CountAsync());

        var first = await context.GameweekResults.SingleAsync(r => r.Participant.FplEntryId == 1);
        Assert.Equal(("2026/27", "September", 87, "Player 9"),
            (first.Season, first.Month, first.SharksPoints, first.CaptainName));
    }

    [Fact]
    public async Task Two_saves_at_the_same_time_are_safe()
    {
        await Task.WhenAll(SaveResultsAsync(3), SaveResultsAsync(3), SaveResultsAsync(3));

        await using var context = _database.Open();
        Assert.Equal(9, await context.GameweekResults.CountAsync());

        // Everyone had a team by gameweek 3, manager 8 too.
        Assert.True(await context.GameweekResults.AllAsync(r => r.Played));
    }

    [Fact]
    public async Task A_gameweek_that_is_not_final_cannot_be_saved()
    {
        _api.Fpl.IsFinal = false;

        Assert.Equal(HttpStatusCode.Conflict,
            (await _admin.PostAsync("/api/admin/results/5", null)).StatusCode);
    }
}

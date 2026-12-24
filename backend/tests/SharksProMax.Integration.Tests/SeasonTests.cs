using System.Net;
using System.Net.Http.Json;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Integration.Tests;

// The winners page, and the weeks between two seasons.
public class SeasonTests : IAsyncLifetime
{
    private TestDatabase _database = null!;

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 4);

        // They were all here last season too.
        await _database.RunAsync("""UPDATE "SharksParticipants" SET "JoinedSeason" = '2025/26'""");
    }

    public async Task DisposeAsync() => await _database.DisposeAsync();

    // scores[0] belongs to manager 1, and so on. "teamsIn" are the managers
    // that were in. FakeFpl's August is gameweek 1 to 3, September is 4 to 6.
    private async Task AddWeekAsync(string season, int gameweek, int[] scores, params int[] teamsIn)
    {
        await using var context = _database.Open();
        var members = context.SharksParticipants.ToDictionary(member => member.FplEntryId);

        for (var id = 1; id <= scores.Length; id++)
        {
            context.GameweekResults.Add(new GameweekResult
            {
                Season = season, Gameweek = gameweek, Month = gameweek <= 3 ? "August" : "September",
                Participant = members[id], Played = true, FplPoints = scores[id - 1], SharksPoints = scores[id - 1]
            });
        }

        context.GameweekEntries.AddRange(teamsIn.Select(id => new GameweekEntry
        {
            Season = season, Gameweek = gameweek, Participant = members[id]
        }));

        await context.SaveChangesAsync();
    }

    private static Task<WinnersDto?> GetAsync(TestApi api, string query = "") =>
        api.CreateSecureClient().GetFromJsonAsync<WinnersDto>("/api/seasons/winners" + query);

    private static string Ids(IEnumerable<WinnerTeamDto> teams) =>
        string.Join(",", teams.Select(team => team.EntryId));

    [Fact]
    public async Task Winners_come_from_the_saved_scores_and_are_never_guessed()
    {
        await AddWeekAsync("2026/27", 1, [50, 60, 70, 99], 1, 2, 3);   // 4 was not in
        await AddWeekAsync("2026/27", 2, [50, 60, 70, 99]);           // nobody wrote it down
        await AddWeekAsync("2026/27", 3, [80, 80, 10, 10], 1, 2, 3);   // shared
        await AddWeekAsync("2026/27", 4, [10, 20, 30, 40], 4);         // alone
        await AddWeekAsync("2026/27", 5, [10, 20, 90], 1, 3, 4);       // one score is missing

        using var api = new TestApi(_database);
        var winners = (await GetAsync(api))!;

        Assert.Equal(("2026/27", true), (winners.Season, winners.IsCurrent));
        Assert.Equal([5, 4, 3, 2, 1], winners.Gameweeks.Select(week => week.GameweekId));

        var weeks = winners.Gameweeks.ToDictionary(week => week.GameweekId);
        Assert.Equal(("3", 70, 10, 3), (Ids(weeks[1].Winners), weeks[1].Points, weeks[1].Gap, weeks[1].TeamsIn));
        Assert.Equal((0, 0, (int?)null), (weeks[2].Winners.Count, weeks[2].TeamsIn, weeks[2].Points));
        Assert.Equal(("1,2", 80, (int?)null), (Ids(weeks[3].Winners), weeks[3].Points, weeks[3].Gap));
        Assert.Equal(("4", 40, (int?)null), (Ids(weeks[4].Winners), weeks[4].Points, weeks[4].Gap));
        Assert.Equal((0, 3), (weeks[5].Winners.Count, weeks[5].TeamsIn));

        // Everybody won once, because a shared win counts for both.
        Assert.Equal(1, winners.MostWinsCount);
        Assert.Equal("1,2,3,4", Ids(winners.MostWins));

        // August is over: 180, 200, 150 and 208. September is not.
        var month = Assert.Single(winners.Months);
        Assert.Equal(("August", 1, 3, 208, 8), (month.Name, month.FirstGameweek, month.LastGameweek, month.Points, month.Gap));
        Assert.Equal("4", Ids(month.Winners));

        // The same winner as in the month table of the website.
        var table = await api.CreateSecureClient().GetFromJsonAsync<PeriodLeaderboardDto>("/api/leaderboards/months/August");
        Assert.Equal((208, 4), (table!.Entries[0].SharksPoints, table.Entries[0].EntryId));

        // The same answer without FPL.
        api.BreakFpl();
        var saved = (await GetAsync(api))!;
        Assert.Equal(winners.Gameweeks.Select(week => week.Points), saved.Gameweeks.Select(week => week.Points));
        Assert.Equal(["August"], saved.Months.Select(item => item.Name));
    }

    [Fact]
    public async Task Older_seasons_stay_apart_and_keep_their_own_names()
    {
        await AddWeekAsync("2025/26", 1, [50, 40, 30, 20], 1, 2);
        await AddWeekAsync("2026/27", 1, [10, 20, 30, 40], 1, 2);

        using var api = new TestApi(_database);
        // This season FPL gave number 1 to somebody else.
        api.Fpl.League[0] = new FakeTeam(1, "Stranger", "Stranger FC");

        var old = (await GetAsync(api, "?season=2025/26"))!;
        Assert.Equal((false, "Team 1", 50), (old.IsCurrent, old.Gameweeks[0].Winners[0].TeamName, old.Gameweeks[0].Points));
        // That season is over, so its last month is over too.
        Assert.Equal(["August"], old.Months.Select(month => month.Name));

        var now = (await GetAsync(api))!;
        Assert.Equal(["2026/27", "2025/26"], now.Seasons);
        Assert.Equal(2, now.Gameweeks.Single().Winners[0].EntryId);

        Assert.Equal(HttpStatusCode.NotFound,
            (await api.CreateSecureClient().GetAsync("/api/seasons/winners?season=2020/21")).StatusCode);
    }

    [Fact]
    public async Task Between_two_seasons_we_show_the_last_top_three()
    {
        await AddWeekAsync("2025/26", 37, [50, 60, 70, 60]);
        await AddWeekAsync("2025/26", 38, [10, 10, 10, 10]);

        // The best one stopped after the season. That does not change the past.
        await _database.RunAsync("""UPDATE "SharksParticipants" SET "Status" = 'removed' WHERE "FplEntryId" = 3""");

        using var api = new TestApi(_database);
        var client = api.CreateSecureClient();

        // A season is being played, so there is no break.
        Assert.Equal(HttpStatusCode.NoContent, (await client.GetAsync("/api/seasons/break")).StatusCode);

        // FPL has reset: new gameweeks, and none of them has started. This API was
        // already running, and remembers the last scores.
        using var reset = new TestApi(_database);
        await reset.CreateSecureClient().GetAsync("/api/gameweeks/live");
        ((Microsoft.Extensions.Caching.Memory.MemoryCache)reset.Services
            .GetService(typeof(Microsoft.Extensions.Caching.Memory.IMemoryCache))!).Clear();
        reset.Fpl.Current = 0;
        reset.Fpl.IsFinal = false;
        reset.Fpl.League = [new FakeTeam(3, "Stranger", "Stranger FC")];
        client = reset.CreateSecureClient();

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/gameweeks/leaderboard")).StatusCode);

        var pause = (await client.GetFromJsonAsync<SeasonBreakDto>("/api/seasons/break"))!;
        Assert.Equal(("2025/26", "2026/27"), (pause.LastSeason, pause.NewSeason));
        Assert.NotNull(pause.FirstDeadline);

        // 80 points, and a shared second place. So nobody is third.
        Assert.Equal([(1, 3, 80, "Team 3"), (2, 2, 70, "Team 2"), (2, 4, 70, "Team 4")],
            pause.Top.Select(row => (row.Rank, row.EntryId, row.Points, row.TeamName)));

        // The winners of last season are still there.
        var winners = (await GetAsync(reset))!;
        Assert.Equal(("2025/26", false), (winners.Season, winners.IsCurrent));
    }

    [Fact]
    public async Task The_league_can_be_changed_with_a_setting()
    {
        using var normal = new TestApi(_database);
        await normal.CreateSecureClient().GetAsync("/api/gameweeks/leaderboard");
        Assert.True(normal.Fpl.CountCalls("leagues-classic/1289160/") > 0);

        using var changed = new TestApi(_database) { LeagueSetting = "42" };
        await changed.CreateSecureClient().GetAsync("/api/gameweeks/leaderboard");
        Assert.True(changed.Fpl.CountCalls("leagues-classic/42/") > 0);
        Assert.Equal(0, changed.Fpl.CountCalls("1289160"));

        // A typing mistake stops the API at the start, not halfway a season.
        using var wrong = new TestApi(_database) { LeagueSetting = "12x" };
        Assert.ThrowsAny<Exception>(() => wrong.CreateSecureClient());
    }
}

using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using SharksProMax.API.Controllers;
using SharksProMax.API.Security;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Notifications;

namespace SharksProMax.Integration.Tests;

// In FakeFpl gameweek 5 closed on 1 September at 10:00, and gameweek 6 closes on
// 8 September at 10:00. All phones and the push service are fake.
public class NotificationTests : IAsyncLifetime
{
    private static readonly DateTimeOffset Deadline6 = new(2026, 9, 8, 10, 0, 0, TimeSpan.Zero);

    private TestDatabase _database = null!;
    private readonly FakePush _push = new();
    private readonly List<TestApi> _apis = [];

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();
        await TestApi.AddMembersAsync(_database, 1, 2, 3, 4, 5, 6, 7, 8, 9);
    }

    public async Task DisposeAsync()
    {
        foreach (var api in _apis)
        {
            await api.DisposeAsync();
        }

        await _database.DisposeAsync();
    }

    // One login for each API, because logging in is limited.
    private readonly Dictionary<TestApi, HttpClient> _admins = [];

    private async Task<HttpClient> AdminAsync(TestApi api) =>
        _admins.TryGetValue(api, out var known) ? known : _admins[api] = await api.CreateAdminClientAsync();

    // A second one with the same database is a restart, or another copy.
    private TestApi Start(string? mode = "Everyone")
    {
        var api = new TestApi(_database) { PushSetting = mode, Push = _push };
        _apis.Add(api);
        return api;
    }

    private async Task<FakePhone> TurnOnAsync(TestApi api, int team, bool asAdmin = false)
    {
        var phone = _push.MakePhone();
        var client = asAdmin ? await AdminAsync(api) : api.CreateSecureClient();
        (await TurnOnAsync(client, phone, team)).EnsureSuccessStatusCode();
        return phone;
    }

    private static Task<HttpResponseMessage> TurnOnAsync(HttpClient client, FakePhone phone, int team) =>
        client.PostAsJsonAsync("/api/notifications/on", new
        {
            endpoint = phone.Endpoint, publicKey = phone.PublicKey, secret = phone.Secret, entryId = team, isAdmin = true
        });

    private async Task TickAsync(TestApi api, int gameweek, params int[] teams)
    {
        var admin = await AdminAsync(api);
        var list = await admin.GetFromJsonAsync<EntryList>($"/api/admin/entries/{gameweek}");
        var ids = list!.People.Where(person => teams.Contains(person.EntryId)).Select(person => person.Id);
        (await admin.PutAsJsonAsync($"/api/admin/entries/{gameweek}", new { memberIds = ids, confirmLateChange = true }))
            .EnsureSuccessStatusCode();
    }

    private async Task SaveAsync(TestApi api, int gameweek) =>
        (await (await AdminAsync(api)).PostAsync($"/api/admin/results/{gameweek}", null)).EnsureSuccessStatusCode();

    private static async Task<NotificationStatus> AskAsync(HttpClient client, string? endpoint, string? secret) =>
        (await (await client.PostAsJsonAsync("/api/notifications/status", new { endpoint, secret }))
            .Content.ReadFromJsonAsync<NotificationStatus>())!;

    // ---- What is sent --------------------------------------------------------

    [Fact]
    public async Task The_deadline_goes_to_everybody_once_also_after_a_restart_and_with_two_copies()
    {
        var (one, two) = (Start(), Start());
        var phones = new[] { await TurnOnAsync(one, 1), await TurnOnAsync(one, 1), await TurnOnAsync(one, 2) };

        // Both copies in the same moment.
        await one.RoundAsync(Deadline6.AddHours(-3));
        _push.Take();
        await using (var database = _database.Open())
        {
            await database.PushSent.ExecuteDeleteAsync();
        }

        var (three, four) = (Start(), Start());
        three.Clock.Now = four.Clock.Now = Deadline6.AddHours(-3);
        await Task.WhenAll(three.RoundAsync(), four.RoundAsync());

        var messages = _push.Take();
        Assert.Equal(phones.Select(phone => phone.Endpoint).Order(), messages.Select(item => item.Phone.Endpoint).Order());
        Assert.All(messages, item => Assert.Equal("Gameweek 6 closes at 10:00", item.Message.Title));
        Assert.All(messages, item => Assert.StartsWith("That is in 3 hours.", item.Message.Body));

        // A restart in the same hour.
        await Start().RoundAsync(Deadline6.AddHours(-2.5));
        await two.RoundAsync(Deadline6.AddHours(-2.4));
        Assert.Empty(_push.Take());
    }

    [Fact]
    public async Task A_tick_waits_two_minutes_and_can_be_undone()
    {
        var api = Start();
        var phone = await TurnOnAsync(api, 1);
        await TurnOnAsync(api, 2);
        var start = new DateTimeOffset(2026, 9, 3, 15, 1, 0, TimeSpan.Zero);
        await api.RoundAsync(start);

        // Wrong: undone after one minute.
        await TickAsync(api, 6, 1);
        await api.RoundAsync(start.AddMinutes(1));
        await TickAsync(api, 6);
        await api.RoundAsync(start.AddMinutes(3));
        Assert.Empty(_push.Take());

        // Right this time. Only that team gets it, and an old week never does.
        await TickAsync(api, 6, 1);
        await TickAsync(api, 4, 1, 2);
        await api.RoundAsync(start.AddMinutes(4));
        Assert.Empty(_push.Take());
        await api.RoundAsync(start.AddMinutes(5));
        var message = Assert.Single(_push.Take());
        Assert.Equal(phone, message.Phone);
        Assert.Equal("You're in for gameweek 6", message.Message.Title);

        // Taken away and ticked again: never a second time.
        await TickAsync(api, 6);
        await TickAsync(api, 6, 1);
        await api.RoundAsync(start.AddMinutes(8));
        await Start().RoundAsync(start.AddMinutes(9));
        Assert.Empty(_push.Take());
    }

    [Fact]
    public async Task A_restart_inside_the_two_minutes_does_not_lose_the_tick()
    {
        var api = Start();
        await TurnOnAsync(api, 1);
        api.Clock.Now = new DateTimeOffset(2026, 9, 3, 15, 1, 0, TimeSpan.Zero);
        await TickAsync(api, 6, 1);

        var next = Start();
        await next.RoundAsync(api.Clock.Now.AddMinutes(1));
        Assert.Empty(_push.Take());
        await next.RoundAsync(api.Clock.Now.AddMinutes(2));
        Assert.Single(_push.Take());
    }

    [Fact]
    public async Task A_shared_win_waits_for_the_morning()
    {
        var api = Start();
        var winner = await TurnOnAsync(api, 6);
        var other = await TurnOnAsync(api, 1);
        api.Clock.Now = new DateTimeOffset(2026, 9, 3, 23, 0, 0, TimeSpan.Zero);

        // 6 and 7 get the same score, and 9 has more but is not in.
        api.Fpl.Points[6] = api.Fpl.Points[7] = 105;
        await TickAsync(api, 5, 1, 6, 7);
        await SaveAsync(api, 5);

        await api.RoundAsync(api.Clock.Now.AddMinutes(3));
        await api.RoundAsync(new DateTimeOffset(2026, 9, 4, 6, 59, 0, TimeSpan.Zero));
        Assert.Empty(_push.Take());

        await api.RoundAsync(new DateTimeOffset(2026, 9, 4, 7, 0, 0, TimeSpan.Zero));
        var messages = _push.Take();
        Assert.Equal(2, messages.Count);
        Assert.Matches("^You share the win in gameweek 5 with \\d+ points$", messages.Single(item => item.Phone == winner).Message.Title);
        var text = messages.Single(item => item.Phone == other).Message;
        Assert.Matches("^2 teams share the win in gameweek 5 with \\d+ points$", text.Title);
        Assert.Contains("Team 6 and Team 7", text.Body);
        Assert.Equal("/gameweeks/5", text.Url);

        await api.RoundAsync(new DateTimeOffset(2026, 9, 4, 7, 15, 0, TimeSpan.Zero));
        Assert.Empty(_push.Take());
    }

    [Fact]
    public async Task There_is_no_winner_before_the_gameweek_is_final()
    {
        var api = Start();
        api.Fpl.IsFinal = false;
        await TurnOnAsync(api, 1);
        await TickAsync(api, 5, 1, 2);
        await api.RoundAsync(new DateTimeOffset(2026, 9, 3, 15, 0, 0, TimeSpan.Zero));
        Assert.DoesNotContain(_push.Take(), item => item.Message.Title.Contains("win"));
    }

    [Fact]
    public async Task First_place_must_still_be_true_on_the_next_check()
    {
        var api = Start();
        api.Fpl.IsFinal = false;
        api.Fpl.HasLiveTeams = true;
        var phone = await TurnOnAsync(api, 1);
        var start = new DateTimeOffset(2026, 9, 2, 9, 30, 0, TimeSpan.Zero);
        api.Clock.Now = start.AddHours(-1);
        await TickAsync(api, 5, 1, 2);

        async Task LookAsync(int minutes, int extraForPlayer9)
        {
            api.Fpl.Extra[9] = extraForPlayer9;
            Forget(api);
            await api.RoundAsync(start.AddMinutes(minutes));
        }

        // Team 2 is first when we start. Then team 1, but only for a moment.
        await LookAsync(0, 0);
        _push.Take();
        await LookAsync(5, 9);
        await LookAsync(10, 0);
        Assert.Empty(_push.Take());

        await LookAsync(15, 9);
        await LookAsync(20, 9);
        var message = Assert.Single(_push.Take());
        Assert.Equal(phone, message.Phone);
        Assert.Matches("^You're first now with \\d+ points$", message.Message.Title);
        Assert.Contains("Not final", message.Message.Body);

        // First again on the same day is no news.
        await LookAsync(25, 0);
        await LookAsync(30, 0);
        await LookAsync(35, 9);
        await LookAsync(40, 9);
        Assert.DoesNotContain(_push.Take(), item => item.Phone == phone);
    }

    [Fact]
    public async Task Teams_are_open_only_when_fpl_shows_them()
    {
        var api = Start();
        api.Fpl.IsFinal = false;
        api.Fpl.HasLiveTeams = true;
        api.Fpl.BrokenPath = "/picks/";
        await TurnOnAsync(api, 3);
        var deadline = new DateTimeOffset(2026, 9, 1, 10, 0, 0, TimeSpan.Zero);

        await api.RoundAsync(deadline.AddMinutes(10));
        Assert.Empty(_push.Take());

        api.Fpl.BrokenPath = null;
        Forget(api);
        await api.RoundAsync(deadline.AddMinutes(40));
        Assert.Equal("The teams of gameweek 5 are open", Assert.Single(_push.Take()).Message.Title);
        await api.RoundAsync(deadline.AddMinutes(45));
        Assert.Empty(_push.Take());
    }

    private static void Forget(TestApi api) =>
        ((Microsoft.Extensions.Caching.Memory.MemoryCache)api.Services.GetService(
            typeof(Microsoft.Extensions.Caching.Memory.IMemoryCache))!).Clear();

    [Fact]
    public async Task Admin_phones_hear_about_requests_leavers_failed_saves_and_an_empty_list()
    {
        var api = Start();
        var admin = await TurnOnAsync(api, 1, asAdmin: true);
        var member = await TurnOnAsync(api, 2);
        api.Fpl.League.Add(new FakeTeam(50, "New Person", "New Team"));
        api.Clock.Now = new DateTimeOffset(2026, 9, 3, 15, 0, 0, TimeSpan.Zero);
        await api.RoundAsync();
        _push.Take();

        (await api.CreateSecureClient().PostAsJsonAsync("/api/members/join", new { entryId = 50 })).EnsureSuccessStatusCode();
        await api.RoundAsync(api.Clock.Now.AddMinutes(1));
        Assert.Equal("New Person wants to join Sharks", Assert.Single(_push.Take()).Message.Title);

        var news = (PushNews)api.Services.GetService(typeof(PushNews))!;
        news.SaveFailed(5);
        await api.RoundAsync(api.Clock.Now.AddMinutes(1));
        Assert.Equal("Gameweek 5 is not saved", Assert.Single(_push.Take()).Message.Title);

        api.Fpl.League.RemoveAll(team => team.Id == 3);
        api.Fpl.NotInLeague.Add(3);
        Forget(api);
        await api.RoundAsync(new DateTimeOffset(2026, 9, 4, 12, 0, 0, TimeSpan.Zero));
        Assert.Equal("Team 3 left the FPL league", Assert.Single(_push.Take()).Message.Title);

        await api.RoundAsync(Deadline6.AddHours(-3));
        _push.Take();
        await api.RoundAsync(Deadline6.AddHours(-2));
        var message = Assert.Single(_push.Take());
        Assert.Equal("Nobody is ticked for gameweek 6", message.Message.Title);
        Assert.Equal(admin, message.Phone);
        Assert.NotEqual(member, message.Phone);
    }

    // ---- The switch ------------------------------------------------------------

    [Theory]
    [InlineData(null)]
    [InlineData("Off")]
    [InlineData("evrybody")]
    public async Task Off_sends_nothing_and_shows_nothing(string? mode)
    {
        // Phones that said yes while it was on.
        await TurnOnAsync(Start(), 1, asAdmin: true);

        var api = Start(mode);
        await api.RoundAsync(Deadline6.AddHours(-3));
        Assert.Equal(0, _push.Calls);

        var admin = await AdminAsync(api);
        Assert.False((await AskAsync(admin, null, null)).IsOpen);
        Assert.Equal(HttpStatusCode.Forbidden, (await TurnOnAsync(admin, _push.MakePhone(), 1)).StatusCode);
    }

    [Fact]
    public async Task Admin_mode_is_only_for_phones_of_admins()
    {
        var before = Start();
        await TurnOnAsync(before, 2);

        var api = Start("Admin");
        var visitor = api.CreateSecureClient();
        Assert.Equal(new NotificationStatus(false, false, null, null), await AskAsync(visitor, null, null));

        // The phone says that it is an admin. Nobody believes it.
        Assert.Equal(HttpStatusCode.Forbidden, (await TurnOnAsync(visitor, _push.MakePhone(), 1)).StatusCode);

        var phone = await TurnOnAsync(api, 1, asAdmin: true);
        await api.RoundAsync(Deadline6.AddHours(-3));
        Assert.Equal(phone, Assert.Single(_push.Take()).Phone);

        // After logging out it still sees its own settings.
        var status = await AskAsync(visitor, phone.Endpoint, phone.Secret);
        Assert.True(status is { IsOpen: true, Phone: { IsAdmin: true, EntryId: 1 } });

        // The cards wait for "Everyone", also for an admin.
        Assert.False(status.IsForEveryone);
        Assert.False((await AskAsync(await AdminAsync(api), null, null)).IsForEveryone);
        Assert.True((await AskAsync(before.CreateSecureClient(), null, null)).IsForEveryone);
    }

    [Fact]
    public async Task In_everyone_mode_a_member_phone_is_not_an_admin_phone()
    {
        var api = Start();
        var phone = await TurnOnAsync(api, 1);
        var visitor = api.CreateSecureClient();
        Assert.False((await AskAsync(visitor, phone.Endpoint, phone.Secret)).Phone!.IsAdmin);

        // Turned on again while logged in: now it is one.
        (await TurnOnAsync(await AdminAsync(api), phone, 1)).EnsureSuccessStatusCode();
        Assert.True((await AskAsync(visitor, phone.Endpoint, phone.Secret)).Phone!.IsAdmin);
    }

    [Fact]
    public async Task The_test_goes_to_one_admin_phone_and_not_at_night()
    {
        var api = Start("Admin");
        var phone = await TurnOnAsync(api, 1, asAdmin: true);
        await TurnOnAsync(api, 2, asAdmin: true);
        var admin = await AdminAsync(api);
        var body = new { endpoint = phone.Endpoint, secret = phone.Secret };

        Assert.Equal(HttpStatusCode.Unauthorized,
            (await api.CreateSecureClient().PostAsJsonAsync("/api/admin/notifications/test", body)).StatusCode);

        (await admin.PostAsJsonAsync("/api/admin/notifications/test", body)).EnsureSuccessStatusCode();
        Assert.Equal(phone, Assert.Single(_push.Take()).Phone);

        api.Clock.Now = new DateTimeOffset(2026, 9, 3, 22, 0, 0, TimeSpan.Zero);
        Assert.Equal(HttpStatusCode.Conflict,
            (await admin.PostAsJsonAsync("/api/admin/notifications/test", body)).StatusCode);
        Assert.Empty(_push.Take());
    }

    // ---- Safety ------------------------------------------------------------------

    [Fact]
    public async Task Nobody_can_read_or_change_another_phone()
    {
        var api = Start();
        var phone = await TurnOnAsync(api, 1);
        var visitor = api.CreateSecureClient();
        var wrong = _push.MakePhone().Secret;

        Assert.Null((await AskAsync(visitor, phone.Endpoint, wrong)).Phone);
        Assert.Null((await AskAsync(visitor, phone.Endpoint, null)).Phone);
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.PostAsJsonAsync(
            "/api/notifications/change", new { endpoint = phone.Endpoint, secret = wrong, entryId = 2 })).StatusCode);
        await visitor.PostAsJsonAsync("/api/notifications/off", new { endpoint = phone.Endpoint, secret = wrong });

        // Somebody who knows the address cannot take it over with other keys.
        Assert.Equal(HttpStatusCode.Conflict, (await visitor.PostAsJsonAsync("/api/notifications/on",
            new { endpoint = phone.Endpoint, publicKey = phone.PublicKey, secret = wrong, entryId = 2 })).StatusCode);

        Assert.Equal(1, (await AskAsync(visitor, phone.Endpoint, phone.Secret)).Phone!.EntryId);
    }

    [Fact]
    public async Task Choices_and_the_team_follow_the_phone_and_off_deletes_it()
    {
        var api = Start();
        var phone = await TurnOnAsync(api, 1);
        var visitor = api.CreateSecureClient();
        var all = (await AskAsync(visitor, phone.Endpoint, phone.Secret)).Phone!;
        Assert.Equal(StoryChoice.All, all.Stories);

        // Another team, and no more news about the deadline.
        (await visitor.PostAsJsonAsync("/api/notifications/change", new
        {
            endpoint = phone.Endpoint, secret = phone.Secret, entryId = 2, choices = all with { Deadline = false, IsAdmin = true }
        })).EnsureSuccessStatusCode();
        var status = (await AskAsync(visitor, phone.Endpoint, phone.Secret)).Phone!;
        Assert.True(status is { EntryId: 2, Deadline: false, IsAdmin: false });

        api.Clock.Now = new DateTimeOffset(2026, 9, 7, 15, 0, 0, TimeSpan.Zero);
        await TickAsync(api, 6, 1);
        await api.RoundAsync(api.Clock.Now.AddMinutes(3));
        Assert.Empty(_push.Take());
        await TickAsync(api, 6, 1, 2);
        await api.RoundAsync(api.Clock.Now.AddMinutes(3));
        Assert.Contains("Team 2", Assert.Single(_push.Take()).Message.Body);
        await api.RoundAsync(Deadline6.AddHours(-3));
        Assert.Empty(_push.Take());

        // Off deletes the row. On again does not repeat what the team had.
        await visitor.PostAsJsonAsync("/api/notifications/off", new { endpoint = phone.Endpoint, secret = phone.Secret });
        await using (var database = _database.Open())
        {
            Assert.Empty(database.PushPhones);
        }

        (await TurnOnAsync(visitor, _push.MakePhone(), 2)).EnsureSuccessStatusCode();
        await Start().RoundAsync(Deadline6.AddHours(-2.9));
        Assert.DoesNotContain(_push.Take(), item => item.Message.Title.StartsWith("You're in"));
    }

    [Fact]
    public async Task A_phone_that_is_gone_is_deleted_and_the_others_still_get_theirs()
    {
        var api = Start();
        var gone = await TurnOnAsync(api, 1);
        var good = await TurnOnAsync(api, 2);
        _push.Gone.Add(gone.Endpoint);

        await api.RoundAsync(Deadline6.AddHours(-3));
        Assert.Equal(good, Assert.Single(_push.Take()).Phone);
        await using var database = _database.Open();
        Assert.Equal(good.Endpoint, Assert.Single(database.PushPhones).Endpoint);
    }

    [Fact]
    public async Task A_busy_push_service_is_asked_once_more()
    {
        var api = Start();
        await TurnOnAsync(api, 1);
        _push.Answers.Enqueue(HttpStatusCode.ServiceUnavailable);
        await api.RoundAsync(Deadline6.AddHours(-3));
        Assert.Single(_push.Take());
        Assert.Equal(2, _push.Calls);
    }

    [Theory]
    [InlineData("http://fcm.googleapis.com/fcm/send/a")]
    [InlineData("https://fcm.googleapis.com.evil.com/a")]
    [InlineData("https://evil.com/fcm.googleapis.com")]
    [InlineData("https://fcm.googleapis.com:8443/a")]
    [InlineData("https://user@fcm.googleapis.com/a")]
    [InlineData("https://push.apple.com.evil.com/a")]
    [InlineData("https://evilpush.apple.com/a")]
    [InlineData("https://localhost/a")]
    [InlineData("https://169.254.169.254/latest")]
    [InlineData("not an address")]
    public async Task Only_real_push_services_are_accepted(string endpoint)
    {
        var phone = _push.MakePhone();
        var answer = await Start().CreateSecureClient().PostAsJsonAsync("/api/notifications/on",
            new { endpoint, publicKey = phone.PublicKey, secret = phone.Secret, entryId = 1 });
        Assert.Equal(HttpStatusCode.BadRequest, answer.StatusCode);
    }

    [Theory]
    [InlineData("https://web.push.apple.com/abc")]
    [InlineData("https://updates.push.services.mozilla.com/wpush/v2/abc")]
    [InlineData("https://wns2-par02p.notify.windows.com/w/?token=abc")]
    [InlineData("https://jmt17.google.com/fcm/send/abc")]
    public void The_push_services_of_all_browsers_are_known(string endpoint) => Assert.True(PushAddress.IsReal(endpoint));

    [Fact]
    public async Task Turning_on_is_limited_and_only_for_members()
    {
        var client = Start().CreateSecureClient();
        Assert.Equal(HttpStatusCode.BadRequest, (await TurnOnAsync(client, _push.MakePhone(), 999)).StatusCode);

        for (var i = 1; i < LoginRateLimit.TurnOnsPerVisitor; i++)
        {
            (await TurnOnAsync(client, _push.MakePhone(), 1)).EnsureSuccessStatusCode();
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, (await TurnOnAsync(client, _push.MakePhone(), 1)).StatusCode);
    }

    [Fact]
    public async Task Nothing_private_is_in_the_log()
    {
        var api = Start();
        var phones = new[] { await TurnOnAsync(api, 1), await TurnOnAsync(api, 2), await TurnOnAsync(api, 3) };
        _push.Gone.Add(phones[0].Endpoint);
        _push.Answers.Enqueue(HttpStatusCode.BadRequest);
        await api.RoundAsync(Deadline6.AddHours(-3));

        Assert.NotEmpty(api.Log.Lines);
        var log = string.Join("\n", api.Log.Lines);
        Assert.All(phones, phone =>
        {
            Assert.DoesNotContain(phone.Endpoint[^20..], log);
            Assert.DoesNotContain(phone.Secret, log);
            Assert.DoesNotContain(phone.PublicKey, log);
        });
        Assert.DoesNotContain(FakePush.PrivateKey, log);
    }

    [Fact]
    public async Task Without_the_tables_everything_else_works()
    {
        await _database.RunAsync("""DROP TABLE "PushPhones"; DROP TABLE "PushSent";""");
        var api = Start();
        var client = api.CreateSecureClient();
        await api.RoundAsync(Deadline6.AddHours(-3));

        (await client.GetAsync("/api/gameweeks/leaderboard")).EnsureSuccessStatusCode();
        await TickAsync(api, 6, 1);
        await SaveAsync(api, 5);
        await api.RoundAsync(Deadline6.AddHours(-2));
        Assert.False((await AskAsync(client, null, null)).IsOpen);
        Assert.Equal(0, _push.Calls);
    }

    [Fact]
    public async Task When_fpl_is_down_the_deadline_still_goes_out_and_nothing_else_breaks()
    {
        var api = Start();
        await TurnOnAsync(api, 1);
        await api.RoundAsync(Deadline6.AddHours(-13));
        _push.Take();

        api.BreakFpl();
        await api.RoundAsync(Deadline6.AddHours(-3));
        Assert.Equal("Gameweek 6 closes at 10:00", Assert.Single(_push.Take()).Message.Title);

        // A copy that never saw FPL just waits.
        var blind = Start();
        blind.Fpl.IsDown = true;
        await blind.RoundAsync(Deadline6.AddHours(-3));
        Assert.Empty(_push.Take());
    }

    [Fact]
    public async Task A_slow_push_service_does_not_slow_the_scores()
    {
        var api = Start();
        for (var team = 1; team <= 9; team++)
        {
            await TurnOnAsync(api, team);
        }

        var client = api.CreateSecureClient();
        (await client.GetAsync("/api/gameweeks/leaderboard")).EnsureSuccessStatusCode();
        _push.Wait = TimeSpan.FromSeconds(2);
        var round = api.RoundAsync(Deadline6.AddHours(-3));
        await Task.Delay(300);

        var watch = System.Diagnostics.Stopwatch.StartNew();
        (await client.GetAsync("/api/gameweeks/leaderboard")).EnsureSuccessStatusCode();
        Assert.False(round.IsCompleted);
        Assert.True(watch.Elapsed < TimeSpan.FromSeconds(1.5), $"{watch.Elapsed}");
        await round;
        Assert.True(api.Fpl.MostAtOnce <= 4);
    }

    // ---- Stories -----------------------------------------------------------------

    [Fact]
    public async Task A_normal_day_has_two_stories_and_never_the_same_again()
    {
        var api = Start();
        await TurnOnAsync(api, 1);
        api.Website.Stories =
        [
            new("5:a:1", "a", "First.", "Body.", 70), new("5:a:2", "a", "Same type.", "Body.", 69),
            new("5:b:1", "b", "Second.", "Body.", 60), new("5:c:1", "c", "Third.", "Body.", 50)
        ];

        var titles = new List<string>();
        for (var time = new DateTimeOffset(2026, 9, 4, 7, 0, 0, TimeSpan.Zero); time.Hour < 23; time = time.AddMinutes(5))
        {
            await api.RoundAsync(time);
            titles.AddRange(_push.Take().Select(item => $"{item.At:HH:mm} {item.Message.Title} {item.Message.Url}"));
        }

        Assert.Equal(["12:00 First. /stories?story=5%3Aa%3A1", "18:00 Second. /stories?story=5%3Ab%3A1"], titles);

        // The next day a type may come back, but not the same story.
        await api.RoundAsync(new DateTimeOffset(2026, 9, 5, 12, 0, 0, TimeSpan.Zero));
        Assert.Equal("Same type.", Assert.Single(_push.Take()).Message.Title);
    }

    [Fact]
    public async Task A_season_story_is_the_same_story_on_another_day()
    {
        var api = Start();
        await TurnOnAsync(api, 1);
        api.Website.Stories = [new("5:record:all~4", "record", "First.", "Body.", 70)];
        await api.RoundAsync(new DateTimeOffset(2026, 9, 4, 12, 0, 0, TimeSpan.Zero));
        Assert.Single(_push.Take());

        api.Website.Stories = [new("5:record:all~5", "record", "In other words.", "Body.", 70)];
        await api.RoundAsync(new DateTimeOffset(2026, 9, 5, 12, 0, 0, TimeSpan.Zero));
        Assert.Empty(_push.Take());
    }

    [Fact]
    public async Task Just_after_the_deadline_it_is_still_a_match_day()
    {
        // FPL needs a while before it shows the new gameweek as the current one.
        var api = Start();
        api.Fpl.NextKickOff = Deadline6.AddHours(9);
        var all = await TurnOnAsync(api, 1);
        var best = await TurnOnAsync(api, 2);
        var status = (await AskAsync(api.CreateSecureClient(), best.Endpoint, best.Secret)).Phone!;
        (await api.CreateSecureClient().PostAsJsonAsync("/api/notifications/change", new
        {
            endpoint = best.Endpoint, secret = best.Secret, entryId = 2, choices = status with { Stories = StoryChoice.Best }
        })).EnsureSuccessStatusCode();
        api.Website.Stories = [new("5:a:1", "a", "First.", "Body.", 70)];

        await api.RoundAsync(Deadline6.AddHours(2));

        // The best story of a match day is still to come.
        Assert.Equal(all.Endpoint, Assert.Single(_push.Take()).Phone.Endpoint);
    }

    [Fact]
    public async Task When_the_website_is_down_the_story_comes_a_bit_later()
    {
        var api = Start();
        await TurnOnAsync(api, 1);
        api.Website.Stories = [new("5:a:1", "a", "First.", "Body.", 70)];
        api.Website.IsDown = true;
        await api.RoundAsync(new DateTimeOffset(2026, 9, 4, 12, 0, 0, TimeSpan.Zero));
        Assert.Empty(_push.Take());

        api.Website.IsDown = false;
        await api.RoundAsync(new DateTimeOffset(2026, 9, 4, 12, 15, 0, TimeSpan.Zero));
        Assert.Single(_push.Take());
    }
}

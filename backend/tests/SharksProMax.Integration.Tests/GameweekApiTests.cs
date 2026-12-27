using System.Net;
using System.Net.Http.Json;
using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Integration.Tests;

public class GameweekApiTests : IDisposable
{
    private readonly TestApi _api = new();
    private readonly HttpClient _client;

    public GameweekApiTests() => _client = _api.CreateSecureClient();

    public void Dispose() => _api.Dispose();

    [Theory]
    [InlineData("GET", "/api/payments")]
    [InlineData("POST", "/api/payments")]
    [InlineData("GET", "/api/payments/some-reference")]
    [InlineData("POST", "/api/payments/webhook")]
    [InlineData("POST", "/api/paystack/webhook")]
    [InlineData("GET", "/api/sms-test")]
    [InlineData("POST", "/api/sms-test")]
    [InlineData("GET", "/api/gameweeks/summary")]
    [InlineData("GET", "/api/admin/overview")]
    [InlineData("GET", "/api/admin/participants")]
    public async Task Removed_endpoints_are_gone(string method, string path)
    {
        var response = await _client.SendAsync(new HttpRequestMessage(new(method), path));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task The_api_has_only_these_endpoints()
    {
        // If someone adds an endpoint, this test asks them to think about it.
        var document = await _client.GetFromJsonAsync<System.Text.Json.JsonElement>("/openapi/v1.json");
        var paths = document.GetProperty("paths").EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal);

        Assert.Equal(
        [
            "/api/admin/entries/{gameweek}",
            "/api/admin/login", "/api/admin/logout", "/api/admin/me",
            "/api/admin/members", "/api/admin/members/{id}/approve",
            "/api/admin/members/{id}/refuse", "/api/admin/members/{id}/remove",
            "/api/admin/notifications", "/api/admin/notifications/test",
            "/api/admin/results", "/api/admin/results/corrections",
            "/api/admin/results/{gameweek}", "/api/admin/results/{gameweek}/again",
            "/api/fpl/managers",
            "/api/gameweeks", "/api/gameweeks/current",
            "/api/gameweeks/leaderboard", "/api/gameweeks/live", "/api/gameweeks/next/entries",
            "/api/gameweeks/teams",
            "/api/gameweeks/{gameweek}/fixtures", "/api/gameweeks/{gameweek}/leaderboard",
            "/api/gameweeks/{gameweek}/owners",
            "/api/gameweeks/{gameweek}/teams",
            "/api/leaderboards/months/{month}", "/api/leaderboards/season",
            "/api/members/join", "/api/members/{entryId}",
            "/api/notifications/change", "/api/notifications/off",
            "/api/notifications/on", "/api/notifications/status",
            "/api/seasons/break", "/api/seasons/facts-version", "/api/seasons/memory", "/api/seasons/memory/version",
            "/api/seasons/winners"
        ], paths);
    }

    [Theory]
    [InlineData("GET", "/api/admin/members")]
    [InlineData("POST", "/api/admin/members/00000000-0000-0000-0000-000000000001/approve")]
    [InlineData("POST", "/api/admin/members/00000000-0000-0000-0000-000000000001/remove")]
    [InlineData("GET", "/api/admin/entries/5")]
    [InlineData("PUT", "/api/admin/entries/5")]
    [InlineData("GET", "/api/admin/results")]
    [InlineData("POST", "/api/admin/results/5")]
    [InlineData("POST", "/api/admin/results/5/again")]
    [InlineData("GET", "/api/admin/results/corrections")]
    [InlineData("GET", "/api/admin/notifications")]
    [InlineData("POST", "/api/admin/notifications/test")]
    public async Task Admin_endpoints_need_the_login(string method, string path)
    {
        var response = await _client.SendAsync(new HttpRequestMessage(new(method), path));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(39)]
    [InlineData(-1)]
    public async Task Bad_gameweeks_never_reach_fpl(int gameweek)
    {
        var response = await _client.GetAsync($"/api/gameweeks/{gameweek}/fixtures");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(_api.Fpl.Calls);
    }

    [Fact]
    public async Task Many_visitors_cause_one_fpl_call()
    {
        var visits = Enumerable.Range(0, 50)
            .Select(_ => _client.GetFromJsonAsync<List<FixtureDto>>("/api/gameweeks/5/fixtures"));

        var answers = await Task.WhenAll(visits);

        Assert.All(answers, fixtures => Assert.Equal(2, Assert.Single(fixtures!).Events.Count));
        Assert.Equal(1, _api.Fpl.CountCalls("fixtures"));
        Assert.Equal(1, _api.Fpl.CountCalls("bootstrap"));
    }

    [Theory]
    [InlineData("/api/gameweeks/current")]
    [InlineData("/api/gameweeks/5/fixtures")]
    public async Task Fpl_down_gives_a_friendly_error_and_then_recovers(string path)
    {
        _api.Fpl.IsDown = true;

        var response = await _client.GetAsync(path);
        var text = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Contains("FPL is not answering", text);
        Assert.DoesNotContain("Exception", text);

        // After a failure we leave FPL alone for 30 seconds.
        var callsBefore = _api.Fpl.Calls.Count;
        await _client.GetAsync(path);
        Assert.Equal(callsBefore, _api.Fpl.Calls.Count);

        // Then we try again. The error must not be saved in the cache.
        _api.Fpl.IsDown = false;
        _api.Clock.Now += TimeSpan.FromSeconds(31);
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync(path)).StatusCode);
    }

    [Fact]
    public async Task Every_gameweek_has_its_deadline()
    {
        var gameweeks = await _client.GetFromJsonAsync<List<GameweekDto>>("/api/gameweeks");

        // The fake FPL has gameweek 6 as the next one, on 8 September.
        Assert.Equal(6, gameweeks!.Count);
        Assert.Equal(
            new DateTimeOffset(2026, 9, 8, 10, 0, 0, TimeSpan.Zero),
            gameweeks.Single(gameweek => gameweek.Id == 6).DeadlineTime);
    }

    [Fact]
    public async Task Answers_are_compressed_and_never_saved_by_vercel()
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/gameweeks");
        request.Headers.Add("Accept-Encoding", "gzip");

        var response = await _client.SendAsync(request);

        Assert.Equal("gzip", response.Content.Headers.ContentEncoding.Single());
        Assert.True(response.Headers.CacheControl!.NoStore);
    }
}

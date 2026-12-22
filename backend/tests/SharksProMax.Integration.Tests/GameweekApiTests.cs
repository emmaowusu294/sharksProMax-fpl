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
            "/api/admin/login", "/api/admin/logout", "/api/admin/me",
            "/api/fpl/managers",
            "/api/gameweeks", "/api/gameweeks/current",
            "/api/gameweeks/leaderboard", "/api/gameweeks/{gameweek}/fixtures"
        ], paths);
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

    [Fact]
    public async Task Leaderboard_uses_our_rules_and_shows_each_deduction()
    {
        var board = await _client.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard");
        LeaderboardEntryDto Get(int id) => board!.Entries.Single(e => e.EntryId == id);

        Assert.Equal(5, board!.GameweekId);
        Assert.False(board.IsProvisional);

        // 100 FPL points - 4 transfers - 9 for the tripled vice-captain.
        Assert.Equal((100, 4, 9, 0, 87),
            (Get(1).FplPoints, Get(1).TransferCost, Get(1).TripleCaptainExtra, Get(1).BenchBoostPoints, Get(1).SharksPoints));

        // 101 FPL points - bench of 12 + 13 + 14 + 15 = 54.
        Assert.Equal((101, 0, 0, 54, 47),
            (Get(2).FplPoints, Get(2).TransferCost, Get(2).TripleCaptainExtra, Get(2).BenchBoostPoints, Get(2).SharksPoints));

        Assert.Equal(102, Get(3).SharksPoints); // Wildcard
        Assert.Equal(103, Get(4).SharksPoints); // Free Hit
        Assert.Equal(100, Get(5).SharksPoints); // 104 - 4

        Assert.Equal(9, board.Entries[0].EntryId);
        Assert.Equal(1, board.Entries[0].Rank);

        // Picks only for the two managers who need them.
        Assert.Equal(2, _api.Fpl.CountCalls("/picks/"));
        Assert.Equal(1, _api.Fpl.CountCalls("/live/"));
        Assert.InRange(_api.Fpl.MostAtOnce, 2, 4);
    }

    [Fact]
    public async Task Scores_are_provisional_while_fpl_has_not_finished()
    {
        _api.Fpl.IsFinal = false;

        var board = await _client.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard");

        Assert.True(board!.IsProvisional);
        Assert.All(board.Entries, entry => Assert.True(entry.IsProvisional));
    }

    [Fact]
    public async Task Missing_picks_leave_that_score_empty_and_provisional()
    {
        _api.Fpl.BrokenPath = "/entry/1/event/5/picks/";

        var board = await _client.GetFromJsonAsync<GameweekLeaderboardDto>("/api/gameweeks/leaderboard");
        var last = board!.Entries[^1];

        Assert.Equal(1, last.EntryId);
        Assert.Equal(100, last.FplPoints);
        Assert.Null(last.SharksPoints);
        Assert.Null(last.Rank);
        Assert.True(last.IsProvisional);
        Assert.Equal(8, board.Entries.Count(entry => !entry.IsProvisional));
    }

    [Theory]
    [InlineData("/api/gameweeks/leaderboard")]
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

        // The error must not be saved in the cache.
        _api.Fpl.IsDown = false;
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync(path)).StatusCode);
    }

    [Fact]
    public async Task Answers_are_compressed_and_never_saved_by_vercel()
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/gameweeks/leaderboard");
        request.Headers.Add("Accept-Encoding", "gzip");

        var response = await _client.SendAsync(request);

        Assert.Equal("gzip", response.Content.Headers.ContentEncoding.Single());
        Assert.True(response.Headers.CacheControl!.NoStore);
    }
}

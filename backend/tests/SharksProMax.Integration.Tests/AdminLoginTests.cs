using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http;
using Microsoft.Extensions.Options;
using SharksProMax.API.Security;

namespace SharksProMax.Integration.Tests;

public class AdminLoginTests : IDisposable
{
    private readonly TestApi _api = new();
    private readonly HttpClient _client;

    public AdminLoginTests() => _client = _api.CreateSecureClient();

    public void Dispose() => _api.Dispose();

    // "connectedFrom" is the address Azure's own server adds at the end.
    private async Task<HttpStatusCode> Login(
        string code = "wrong",
        string connectedFrom = "76.76.21.1",
        string? visitor = null,
        string? proxyKey = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/admin/login")
        {
            Content = JsonContent.Create(new { accessCode = code })
        };

        request.Headers.Add("X-Forwarded-For", connectedFrom);
        request.Headers.Add("X-Forwarded-Proto", "https");

        if (visitor is not null)
        {
            request.Headers.Add(VisitorAddress.AddressHeader, visitor);
        }

        if (proxyKey is not null)
        {
            request.Headers.Add(VisitorAddress.KeyHeader, proxyKey);
        }

        return (await _client.SendAsync(request)).StatusCode;
    }

    [Fact]
    public async Task Login_check_and_logout_work()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await _client.GetAsync("/api/admin/me")).StatusCode);

        var login = await _client.PostAsJsonAsync("/api/admin/login", new { accessCode = TestApi.AccessCode });
        var cookie = login.Headers.GetValues("Set-Cookie").Single();

        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        Assert.Contains("samesite=lax", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("httponly", cookie);
        Assert.DoesNotContain("domain=", cookie);

        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync("/api/admin/me")).StatusCode);

        await _client.PostAsync("/api/admin/logout", null);
        Assert.Equal(HttpStatusCode.Unauthorized, (await _client.GetAsync("/api/admin/me")).StatusCode);
    }

    [Fact]
    public async Task Visitors_through_our_website_are_counted_separately()
    {
        // Both arrive from the same Vercel address.
        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(HttpStatusCode.Unauthorized,
                await Login(visitor: "41.0.0.1", proxyKey: TestApi.ProxySecret));
        }

        Assert.Equal(HttpStatusCode.TooManyRequests,
            await Login(visitor: "41.0.0.1", proxyKey: TestApi.ProxySecret));

        Assert.Equal(HttpStatusCode.OK,
            await Login(TestApi.AccessCode, visitor: "41.0.0.2", proxyKey: TestApi.ProxySecret));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("guessed-key")]
    public async Task Fake_visitor_address_without_the_key_does_not_help(string? key)
    {
        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, await Login(visitor: $"41.0.0.{i}", proxyKey: key));
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, await Login(visitor: "41.0.0.99", proxyKey: key));
    }

    [Fact]
    public async Task Fake_forwarded_address_does_not_help()
    {
        // The attacker writes the first address. Azure adds the real one at the end.
        for (var i = 0; i < 5; i++)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, await Login(connectedFrom: $"1.1.1.{i}, 9.9.9.9"));
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, await Login(connectedFrom: "1.1.1.99, 9.9.9.9"));
    }

    [Fact]
    public async Task Azure_address_with_a_port_counts_as_one_visitor()
    {
        for (var i = 0; i < 5; i++)
        {
            await Login(connectedFrom: $"9.9.9.9:{5000 + i}");
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, await Login(connectedFrom: "9.9.9.9:6000"));
    }

    [Fact]
    public async Task One_home_cannot_get_more_tries_by_changing_ipv6_address()
    {
        for (var i = 0; i < 5; i++)
        {
            await Login(visitor: $"2001:db8:1:2::{i + 1}", proxyKey: TestApi.ProxySecret);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests,
            await Login(visitor: "2001:db8:1:2::ffff", proxyKey: TestApi.ProxySecret));
        Assert.Equal(HttpStatusCode.Unauthorized,
            await Login(visitor: "2001:db8:1:3::1", proxyKey: TestApi.ProxySecret));
    }

    [Fact]
    public async Task Overall_limit_stops_an_attack_from_many_addresses()
    {
        // 40 different visitors at the same moment, one wrong code each.
        var answers = await Task.WhenAll(Enumerable.Range(1, 40)
            .Select(i => Login(visitor: $"41.0.1.{i}", proxyKey: TestApi.ProxySecret)));

        Assert.Equal(FailedLoginGuard.MaxFailures, answers.Count(a => a == HttpStatusCode.Unauthorized));
        Assert.Equal(10, answers.Count(a => a == HttpStatusCode.TooManyRequests));
    }

    [Fact]
    public void Overall_limit_opens_again_after_the_wait()
    {
        var clock = new TestClock();
        var guard = new FailedLoginGuard(clock);

        for (var i = 0; i < FailedLoginGuard.MaxFailures; i++)
        {
            guard.TryLogin(() => false);
        }

        Assert.Equal(LoginResult.TooManyFailures, guard.TryLogin(() => true));

        clock.Now += FailedLoginGuard.Window;
        Assert.Equal(LoginResult.Success, guard.TryLogin(() => true));
    }

    [Fact]
    public void Fpl_calls_give_up_after_10_seconds()
    {
        var options = _api.Services.GetRequiredService<IOptionsMonitor<HttpClientFactoryOptions>>().Get("FplApi");
        var client = new HttpClient();

        foreach (var action in options.HttpClientActions)
        {
            action(client);
        }

        Assert.Equal(TimeSpan.FromSeconds(10), client.Timeout);
    }

    private class TestClock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UnixEpoch;

        public override DateTimeOffset GetUtcNow() => Now;
    }
}

using Microsoft.Extensions.Configuration;
using SharksProMax.API.Setup;
using SharksProMax.Infrastructure.Fpl.Models;
using SharksProMax.Infrastructure.Fpl;

namespace SharksProMax.Integration.Tests;

public class SettingsTests
{
    private const string Live = "Host=ep-live-1.neon.example;Database=d;Username=u;Password=p";

    private static string? Get(string? development, string? live, bool isDevelopment = true, string? liveHost = null)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DevelopmentConnection"] = development,
                ["ConnectionStrings:DefaultConnection"] = live,
                ["Database:ProductionHost"] = liveHost
            })
            .Build();

        return DatabaseSettings.GetConnectionString(configuration, isDevelopment);
    }

    [Fact]
    public void Azure_uses_the_live_database() =>
        Assert.Equal(Live, Get(null, Live, isDevelopment: false));

    [Fact]
    public void Laptop_uses_its_own_database() =>
        Assert.Equal("Host=localhost;Database=d", Get("Host=localhost;Database=d", Live));

    [Theory]
    [InlineData("Host=ep-live-1.neon.example;Database=d")]
    [InlineData("Host=EP-LIVE-1.neon.example;Database=other")]
    [InlineData("Host=ep-live-1-pooler.neon.example;Database=d")]
    public void Laptop_refuses_the_live_database(string development)
    {
        Assert.Throws<InvalidOperationException>(() => Get(development, Live));
        Assert.Throws<InvalidOperationException>(() => Get(development, null, liveHost: "ep-live-1.neon.example"));
    }

    [Fact]
    public void Laptop_refuses_when_it_cannot_check()
    {
        Assert.Throws<InvalidOperationException>(() => Get("Host=ep-dev.neon.example;Database=d", null));
        Assert.Throws<InvalidOperationException>(() => Get(null, Live));
    }

    [Fact]
    public void Error_never_shows_the_connection_string()
    {
        var error = Assert.Throws<InvalidOperationException>(
            () => Get("postgresql://someone:hidden-password@somewhere/db", Live));

        Assert.DoesNotContain("hidden-password", error.ToString());
    }

    [Fact]
    public void Fixtures_are_kept_60_seconds_when_live_and_longer_when_quiet()
    {
        var now = DateTimeOffset.UnixEpoch;

        TimeSpan For(double hoursToKickoff, bool started = false, bool finished = false) =>
            FixtureCacheTime.Get(
                [new FplFixture { KickoffTime = now.AddHours(hoursToKickoff), Started = started, Finished = finished }], now);

        Assert.Equal(TimeSpan.FromSeconds(60), For(-1, started: true));
        Assert.Equal(TimeSpan.FromSeconds(60), For(-0.01));          // FPL is slow to say "started"
        Assert.Equal(TimeSpan.FromMinutes(6), For(0.1));             // wake up at kick-off
        Assert.Equal(TimeSpan.FromMinutes(15), For(48));
        Assert.Equal(TimeSpan.FromHours(1), For(-5, started: true, finished: true));
        Assert.Equal(TimeSpan.FromDays(1), For(-100, started: true, finished: true));
    }
}

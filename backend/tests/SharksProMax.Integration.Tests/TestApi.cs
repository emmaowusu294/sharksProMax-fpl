using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;

namespace SharksProMax.Integration.Tests;

// Runs our real API in memory with the fake FPL.
// Without a TestDatabase, the database address leads nowhere.
public class TestApi : WebApplicationFactory<Program>
{
    public const string AccessCode = "test-access-code";
    public const string ProxySecret = "test-proxy-secret";

    private readonly string _connectionString;

    public TestApi(TestDatabase? database = null)
    {
        _connectionString = database?.ConnectionString
            ?? "Host=127.0.0.1;Port=1;Database=none";
    }

    public FakeFpl Fpl { get; } = new();

    public TestClock Clock { get; } = new();

    // What the Azure setting Fpl__LeagueId says.
    public string? LeagueSetting { get; init; }

    // What the Azure setting Live__Enabled says. Null means it is not there.
    public string? LiveSetting { get; init; }

    // What the Azure setting SeasonStories__Enabled says.
    public string? SeasonStoriesSetting { get; init; }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DefaultConnection", _connectionString);
        builder.UseSetting("Admin:AccessCode", AccessCode);
        builder.UseSetting("Proxy:Secret", ProxySecret);

        if (LiveSetting is not null)
        {
            builder.UseSetting("Live:Enabled", LiveSetting);
        }

        if (SeasonStoriesSetting is not null)
        {
            builder.UseSetting("SeasonStories:Enabled", SeasonStoriesSetting);
        }

        if (LeagueSetting is not null)
        {
            builder.UseSetting("Fpl:LeagueId", LeagueSetting);
        }

        // Tests save results themselves.
        builder.UseSetting("Results:SaveAutomatically", "false");

        // Makes the API behave as it does on Azure.
        builder.UseSetting("WEBSITE_SITE_NAME", "test");

        builder.ConfigureTestServices(services =>
        {
            // Only our own classes use this clock. The login cookie keeps
            // using the real one.
            services.AddSingleton<TimeProvider>(Clock);
            services.Configure<Microsoft.AspNetCore.Authentication.Cookies.CookieAuthenticationOptions>(
                "Cookies", options => options.TimeProvider = TimeProvider.System);

            services.AddHttpClient<FplApi>()
                .ConfigurePrimaryHttpMessageHandler(() => Fpl);
        });
    }

    // https, because the login cookie only travels over https.
    public HttpClient CreateSecureClient() => CreateClient(
        new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });

    public async Task<HttpClient> CreateAdminClientAsync()
    {
        var client = CreateSecureClient();
        var response = await client.PostAsJsonAsync(
            "/api/admin/login", new { accessCode = AccessCode });
        response.EnsureSuccessStatusCode();

        return client;
    }

    // FPL stops answering, and we forget what it told us before.
    public void BreakFpl()
    {
        Fpl.IsDown = true;
        ((MemoryCache)Services.GetRequiredService<IMemoryCache>()).Clear();
    }

    // Approved members who count from gameweek 1.
    public static async Task AddMembersAsync(TestDatabase database, params int[] entryIds)
    {
        await using var context = database.Open();

        context.SharksParticipants.AddRange(entryIds.Select(id => new SharksParticipant
        {
            FplEntryId = id,
            Name = $"Manager {id}",
            TeamName = $"Team {id}",
            Status = ParticipantStatus.Approved,
            JoinedSeason = "2026/27",
            JoinedGameweek = 1
        }));

        await context.SaveChangesAsync();
    }
}

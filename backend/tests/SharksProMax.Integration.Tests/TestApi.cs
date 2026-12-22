using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Infrastructure.Fpl;

namespace SharksProMax.Integration.Tests;

// Runs our real API in memory, with the fake FPL and a made-up database
// address that leads nowhere.
public class TestApi : WebApplicationFactory<Program>
{
    public const string AccessCode = "test-access-code";
    public const string ProxySecret = "test-proxy-secret";

    public FakeFpl Fpl { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DefaultConnection", "Host=127.0.0.1;Port=1;Database=none");
        builder.UseSetting("Admin:AccessCode", AccessCode);
        builder.UseSetting("Proxy:Secret", ProxySecret);

        // Makes the API behave as it does on Azure.
        builder.UseSetting("WEBSITE_SITE_NAME", "test");

        builder.ConfigureTestServices(services =>
            services.AddHttpClient<FplApi>()
                .ConfigurePrimaryHttpMessageHandler(() => Fpl));
    }

    // https, because the login cookie only travels over https.
    public HttpClient CreateSecureClient() => CreateClient(
        new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });
}

using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Fpl;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services)
    {
        services.AddMemoryCache();

        // Singleton means one shared copy, so all visitors share one cache.
        services.AddSingleton<FplCache>();
        services.AddSingleton<FplHealth>();

        services.AddHttpClient<FplApi>(client =>
        {
            client.BaseAddress = new Uri("https://fantasy.premierleague.com/");

            // Give up after 10 seconds instead of making visitors wait.
            client.Timeout = TimeSpan.FromSeconds(10);
        });

        services.AddScoped<IFplService, FplService>();
        services.AddScoped<FplScoreReader>();
        services.AddScoped<LeaderboardService>();
        services.AddScoped<ResultSaver>();
        services.AddScoped<MemberService>();
        services.AddScoped<EntryService>();

        return services;
    }
}

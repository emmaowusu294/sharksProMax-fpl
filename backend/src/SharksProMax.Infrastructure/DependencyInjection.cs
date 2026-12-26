using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Fpl;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Live;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Results;
using SharksProMax.Infrastructure.Stories;
using SharksProMax.Infrastructure.Teams;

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
        services.AddSingleton<LiveSettings>();
        services.AddSingleton<SeasonStorySettings>();
        services.AddSingleton<FplSettings>();
        services.AddSingleton<LastLiveAnswer>();
        services.AddSingleton<FactsVersion>();
        services.AddSingleton<SaveReminder>();

        services.AddHttpClient<FplApi>(client =>
        {
            client.BaseAddress = new Uri("https://fantasy.premierleague.com/");

            // Give up after 10 seconds instead of making visitors wait.
            client.Timeout = TimeSpan.FromSeconds(10);
        });

        services.AddScoped<IFplService, FplService>();
        services.AddScoped<FplScoreReader>();
        services.AddScoped<LeaderboardService>();
        services.AddScoped<LiveService>();
        services.AddScoped<TeamService>();
        services.AddScoped<SavedPitches>();
        services.AddScoped<PitchSaver>();
        services.AddScoped<SeasonMemory>();
        services.AddScoped<CorrectionFinder>();
        services.AddScoped<SeasonArchive>();
        services.AddScoped<ResultSaver>();
        services.AddScoped<MemberNames>();
        services.AddScoped<LeagueCheck>();
        services.AddScoped<MemberService>();
        services.AddScoped<EntryService>();

        return services;
    }
}

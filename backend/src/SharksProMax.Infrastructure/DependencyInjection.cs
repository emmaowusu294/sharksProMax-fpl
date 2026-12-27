using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Fpl;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Live;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Notifications;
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
        services.AddSingleton<PushNews>();
        services.AddSingleton<PushMemory>();

        services.AddHttpClient<FplApi>(client =>
        {
            client.BaseAddress = new Uri("https://fantasy.premierleague.com/");

            // Give up after 10 seconds instead of making visitors wait.
            client.Timeout = TimeSpan.FromSeconds(10);
        });

        // RemoveAllLoggers: the normal log lines have the whole address in them, and
        // the address of a phone is private.
        services.AddHttpClient<PushSender>(client => client.Timeout = TimeSpan.FromSeconds(10))
            .RemoveAllLoggers()
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });

        services.AddHttpClient<StoryDesk>((provider, client) =>
        {
            client.BaseAddress = provider.GetRequiredService<PushSettings>().Website;

            // The website may have to work out the whole season first.
            client.Timeout = TimeSpan.FromSeconds(30);
        }).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });

        services.AddScoped<PhoneBook>();
        services.AddScoped<Notifier>();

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

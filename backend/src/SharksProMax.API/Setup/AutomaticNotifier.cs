using SharksProMax.Infrastructure.Notifications;

namespace SharksProMax.API.Setup;

// Runs quietly while the API is on, and looks once a minute if a notification
// is due. It has its own time, so it never holds up a visitor or a save.
public class AutomaticNotifier : BackgroundService
{
    private static readonly TimeSpan Pause = TimeSpan.FromMinutes(1);

    private readonly IServiceScopeFactory _scopes;
    private readonly PushSettings _settings;
    private readonly ILogger<AutomaticNotifier> _logger;

    public AutomaticNotifier(IServiceScopeFactory scopes, PushSettings settings, ILogger<AutomaticNotifier> logger)
    {
        _scopes = scopes;
        _settings = settings;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_settings.HasKeys)
        {
            _logger.LogWarning("Notifications are on, but the two keys are missing or do not belong together");
            return;
        }

        using var timer = new PeriodicTimer(Pause);

        do
        {
            try
            {
                using var scope = _scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<Notifier>().RunRoundAsync(stoppingToken);
            }
            catch (Exception problem) when (!stoppingToken.IsCancellationRequested)
            {
                // The rest of the API must not notice this. We try again in a minute.
                _logger.LogWarning("Notifications did not work this time: {Problem}", problem.GetType().Name);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}

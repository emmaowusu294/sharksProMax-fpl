using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.API.Setup;

// Runs quietly while the API is on. Every 15 minutes it checks if FPL has
// marked a new gameweek final, and saves it.
public class AutomaticResultSaver : BackgroundService
{
    private static readonly TimeSpan Pause = TimeSpan.FromMinutes(15);

    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<AutomaticResultSaver> _logger;

    // Remembering this means we do not wake the database up for nothing.
    private string? _lastFinished;

    public AutomaticResultSaver(
        IServiceScopeFactory scopes,
        ILogger<AutomaticResultSaver> logger)
    {
        _scopes = scopes;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Pause);

        do
        {
            try
            {
                await SaveNewGameweeksAsync(stoppingToken);
            }
            catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
            {
                // Never let one bad try stop the API. We try again later.
                _logger.LogWarning(exception, "Could not save results this time");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task SaveNewGameweeksAsync(CancellationToken cancellationToken)
    {
        using var scope = _scopes.CreateScope();

        var season = await scope.ServiceProvider
            .GetRequiredService<FplScoreReader>()
            .GetSeasonAsync(cancellationToken);

        var newest = $"{season.Season}-{season.LastFinalGameweek}";

        if (newest == _lastFinished)
        {
            return;
        }

        var saver = scope.ServiceProvider.GetRequiredService<ResultSaver>();
        var allSaved = true;

        foreach (var status in await saver.GetStatusAsync(cancellationToken))
        {
            if (status.Missing > 0)
            {
                var result = await saver.SaveAsync(status.GameweekId, cancellationToken);
                allSaved &= result?.Missing == 0;
            }
        }

        if (allSaved)
        {
            _lastFinished = newest;
        }
    }
}

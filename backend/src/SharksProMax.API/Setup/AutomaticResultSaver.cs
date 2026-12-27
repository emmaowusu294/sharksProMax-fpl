using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Notifications;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.API.Setup;

// Runs quietly while the API is on. Every 15 minutes it checks if FPL has
// marked a new gameweek final, and saves its scores and pitches.
public class AutomaticResultSaver : BackgroundService
{
    private static readonly TimeSpan Pause = TimeSpan.FromMinutes(15);

    // After two hours an admin has to look at it. Trying for ever would never
    // let the database sleep.
    private const int MaxTries = 8;

    // One bad try happens. After the second one an admin gets a notification.
    private const int TriesBeforeNews = 2;

    private readonly IServiceScopeFactory _scopes;
    private readonly SaveReminder _reminder;
    private readonly PushNews _news;
    private readonly ILogger<AutomaticResultSaver> _logger;

    // Remembering this means we do not wake the database up for nothing.
    private string? _lastFinished;
    private string? _trying;
    private int _tries;

    public AutomaticResultSaver(
        IServiceScopeFactory scopes,
        SaveReminder reminder,
        PushNews news,
        ILogger<AutomaticResultSaver> logger)
    {
        _scopes = scopes;
        _reminder = reminder;
        _news = news;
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

    // One bad gameweek must not stop the others.
    private async Task<bool> TrySaveAsync(int gameweek, CancellationToken cancellationToken)
    {
        try
        {
            // Its own scope, so what failed for one gameweek is not tried again
            // together with the next one.
            using var scope = _scopes.CreateScope();

            var result = await scope.ServiceProvider
                .GetRequiredService<ResultSaver>()
                .SaveAsync(gameweek, cancellationToken);

            return result?.PitchesMissing == 0;
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(exception, "Could not save gameweek {Gameweek}", gameweek);

            return false;
        }
    }

    private async Task SaveNewGameweeksAsync(CancellationToken cancellationToken)
    {
        using var scope = _scopes.CreateScope();

        var season = await scope.ServiceProvider
            .GetRequiredService<FplScoreReader>()
            .GetSeasonAsync(cancellationToken);

        var newest = $"{season.Season}-{season.LastFinalGameweek}";

        // Someone came back, and some of their old scores are not saved yet.
        if (_reminder.Take())
        {
            _lastFinished = null;
            _trying = null;
        }

        if (newest == _lastFinished)
        {
            return;
        }

        var saver = scope.ServiceProvider.GetRequiredService<ResultSaver>();
        var allSaved = true;
        var failed = 0;

        // A missing score also counts as a missing pitch.
        foreach (var status in await saver.GetStatusAsync(cancellationToken))
        {
            if (status.PitchesMissing > 0)
            {
                if (!await TrySaveAsync(status.GameweekId, cancellationToken))
                {
                    allSaved = false;
                    failed = status.GameweekId;
                }
            }
        }

        _tries = _trying == newest ? _tries + 1 : 1;
        _trying = newest;

        if (allSaved)
        {
            _news.SaveWorked();
        }
        else if (_tries == TriesBeforeNews)
        {
            _news.SaveFailed(failed);
        }

        if (!allSaved && _tries == MaxTries)
        {
            _logger.LogWarning("Not everything is saved for {Gameweek}. Look at Admin > Results", newest);
        }

        if (allSaved || _tries >= MaxTries)
        {
            _lastFinished = newest;
        }
    }
}

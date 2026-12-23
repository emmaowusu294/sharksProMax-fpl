using Microsoft.Extensions.Logging;
using SharksProMax.Application.Scoring;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Fpl;

// One manager's gameweek, scored with our rules.
public record FplWeek(
    SharksScore Score,
    bool Played,
    string? Chip,
    string? CaptainName,
    DateTimeOffset? FetchedAt);

// Collects one manager's FPL data for one gameweek
// and gives it to SharksScoring.
public class FplScoreReader
{
    private readonly FplApi _fplApi;
    private readonly TimeProvider _clock;
    private readonly ILogger<FplScoreReader> _logger;

    public FplScoreReader(
        FplApi fplApi,
        TimeProvider clock,
        ILogger<FplScoreReader> logger)
    {
        _fplApi = fplApi;
        _clock = clock;
        _logger = logger;
    }

    public async Task<SeasonInfo> GetSeasonAsync(
        CancellationToken cancellationToken = default) =>
        SeasonInfo.From(
            await _fplApi.GetBootstrapAsync(cancellationToken),
            _clock.GetUtcNow());

    // The same, but gives null when FPL is down.
    public async Task<SeasonInfo?> TryGetSeasonAsync(
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await GetSeasonAsync(cancellationToken);
        }
        catch (FplUnavailableException)
        {
            return null;
        }
    }

    // needsCaptain costs one extra FPL call for each manager,
    // so only ask for it when we save results or show one member.
    public async Task<FplWeek> ReadAsync(
        int entryId,
        int gameweek,
        SeasonInfo season,
        bool needsCaptain = false)
    {
        var isFinal = season.FinalGameweeks.Contains(gameweek);

        FplManagerGameweekHistory? week = null;
        DateTimeOffset? fetchedAt = null;
        string? chip = null;
        string? captain = null;
        List<PickedPlayer>? picks = null;

        try
        {
            var history = await _fplApi.GetHistoryAsync(
                entryId, season.LastFinalGameweek);

            fetchedAt = history.FetchedAt;
            week = history.Current.FirstOrDefault(w => w.Event == gameweek);

            // FPL answered, but this gameweek is not in the list.
            // They had no team yet, so the week counts as 0.
            // While a gameweek is still open, FPL may just be slow.
            if (week is null && isFinal)
            {
                return new FplWeek(
                    new SharksScore(0, 0, 0, 0, 0, IsProvisional: false),
                    Played: false, null, null, fetchedAt);
            }

            chip = history.Chips.FirstOrDefault(c => c.Event == gameweek)?.Name;

            if (week is not null && (needsCaptain || SharksScoring.NeedsPicks(chip)))
            {
                var response = await _fplApi.GetPicksAsync(entryId, gameweek, isFinal);
                var points = await _fplApi.GetPlayerPointsAsync(gameweek, isFinal);

                picks = response.Picks
                    .Select(pick => new PickedPlayer(
                        pick.Position,
                        pick.Multiplier,
                        points.TryGetValue(pick.PlayerId, out var p) ? p : null))
                    .ToList();

                captain = await GetCaptainNameAsync(response.Picks);
            }
        }
        catch (FplUnavailableException exception)
        {
            // One failed manager must not break the whole table.
            // What we could not load stays null, and the score is provisional.
            _logger.LogWarning(
                exception, "Missing FPL data for entry {EntryId}", entryId);
        }

        var score = SharksScoring.Calculate(
            week?.Points, week?.EventTransfersCost, chip, picks, isFinal);

        return new FplWeek(score, Played: true, chip, captain, fetchedAt);
    }

    // The captain is the player who counted 2 or 3 times. That can be the
    // vice-captain. If neither played, we show the captain they picked.
    private async Task<string?> GetCaptainNameAsync(List<FplPick> picks)
    {
        var captain = picks.FirstOrDefault(pick => pick.Multiplier >= 2)
            ?? picks.FirstOrDefault(pick => pick.IsCaptain);

        var bootstrap = await _fplApi.GetBootstrapAsync();

        return bootstrap.Elements
            .FirstOrDefault(player => player.Id == captain?.PlayerId)?.WebName;
    }
}

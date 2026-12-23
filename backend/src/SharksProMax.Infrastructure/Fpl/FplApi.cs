using System.Net.Http.Json;
using System.Text.Json;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Fpl;

// Every call to the FPL website goes through this class.
// The FPL API is unofficial, so it can fail or change at any time.
public class FplApi
{
    private const string LeagueId = "1289160";

    private readonly HttpClient _httpClient;
    private readonly FplCache _cache;
    private readonly FplHealth _health;
    private readonly TimeProvider _clock;

    public FplApi(
        HttpClient httpClient,
        FplCache cache,
        FplHealth health,
        TimeProvider clock)
    {
        _httpClient = httpClient;
        _cache = cache;
        _health = health;
        _clock = clock;
    }

    // Gameweeks, teams and players. This is a big answer (almost 2 MB).
    public Task<FplBootstrapResponse> GetBootstrapAsync(
        CancellationToken cancellationToken = default)
    {
        return _cache.GetAsync(
            "bootstrap",
            () => GetAsync<FplBootstrapResponse>("api/bootstrap-static/"),
            _ => TimeSpan.FromMinutes(5),
            cancellationToken);
    }

    // Everyone in our league. FPL sends the list in pages.
    public Task<List<FplLeagueStanding>> GetLeagueAsync(
        CancellationToken cancellationToken = default)
    {
        return _cache.GetAsync(
            "league",
            async () =>
            {
                var everyone = new List<FplLeagueStanding>();
                var page = 1;
                bool hasNext;

                do
                {
                    var response = await GetAsync<FplLeagueStandingsResponse>(
                        $"api/leagues-classic/{LeagueId}/standings/?page_standings={page}");

                    everyone.AddRange(response.Standings.Results);

                    if (page == 1)
                    {
                        everyone.AddRange(response.NewEntries.Results.Select(
                            newcomer => new FplLeagueStanding
                            {
                                EntryId = newcomer.EntryId,
                                EntryName = newcomer.EntryName,
                                PlayerName = $"{newcomer.FirstName} {newcomer.LastName}".Trim()
                            }));
                    }

                    hasNext = response.Standings.HasNext;
                    page++;
                }
                while (hasNext);

                return everyone.DistinctBy(entry => entry.EntryId).ToList();
            },
            _ => TimeSpan.FromMinutes(5),
            cancellationToken);
    }

    // Not cached here, because FplService caches the finished result.
    public Task<List<FplFixture>> GetFixturesAsync(int gameweek)
    {
        return GetAsync<List<FplFixture>>($"api/fixtures/?event={gameweek}");
    }

    // One manager's weekly points, transfer costs and chips for the season.
    // lastFinalGameweek is part of the name, so when FPL marks a gameweek
    // final we fetch again and never use numbers saved before that.
    public Task<FplManagerHistoryResponse> GetHistoryAsync(
        int entryId,
        int lastFinalGameweek)
    {
        return _cache.GetAsync(
            $"history-{entryId}-{lastFinalGameweek}",
            async () =>
            {
                var history = await GetAsync<FplManagerHistoryResponse>(
                    $"api/entry/{entryId}/history/");

                history.FetchedAt = _clock.GetUtcNow();

                return history;
            },
            _ => TimeSpan.FromMinutes(5));
    }

    public Task<FplPicksResponse> GetPicksAsync(
        int entryId,
        int gameweek,
        bool isFinal)
    {
        return _cache.GetAsync(
            $"picks-{entryId}-{gameweek}-{isFinal}",
            () => GetAsync<FplPicksResponse>(
                $"api/entry/{entryId}/event/{gameweek}/picks/"),
            _ => KeepScoresFor(isFinal));
    }

    // Player ID -> points in that gameweek.
    public Task<Dictionary<int, int>> GetPlayerPointsAsync(
        int gameweek,
        bool isFinal)
    {
        return _cache.GetAsync(
            $"player-points-{gameweek}-{isFinal}",
            async () =>
            {
                var response = await GetAsync<FplLiveResponse>(
                    $"api/event/{gameweek}/live/");

                return response.Players.ToDictionary(
                    player => player.Id,
                    player => player.Stats.TotalPoints);
            },
            _ => KeepScoresFor(isFinal));
    }

    // Final scores do not change, so we can keep them longer.
    private static TimeSpan KeepScoresFor(bool isFinal) =>
        isFinal ? TimeSpan.FromHours(6) : TimeSpan.FromMinutes(2);

    // Turns every kind of FPL failure into one error type,
    // so the rest of the code only has to look for that one.
    private async Task<T> GetAsync<T>(string path)
    {
        // Wait for a free place, so we never make more than 4 calls at once.
        using var place = await _health.WaitForPlaceAsync();

        // If FPL just failed, do not make the visitor wait for it again.
        if (_health.IsDown)
        {
            throw new FplUnavailableException(path);
        }

        try
        {
            var answer = await _httpClient.GetFromJsonAsync<T>(path)
                ?? throw new FplUnavailableException(path);

            _health.Worked();

            return answer;
        }
        catch (Exception exception) when (
            exception is HttpRequestException   // FPL is down or said no
                or TaskCanceledException        // FPL took longer than 10 seconds
                or JsonException)               // FPL sent something we cannot read
        {
            // Without the bootstrap data we can do nothing, so that one
            // failure is enough to say FPL is down.
            _health.Failed(isSerious: path.Contains("bootstrap"));

            throw new FplUnavailableException(path, exception);
        }
    }
}

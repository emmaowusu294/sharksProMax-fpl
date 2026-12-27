using System.Net.Http.Json;
using System.Text.Json;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Fpl;

// Every call to the FPL website goes through this class.
// The FPL API is unofficial, so it can fail or change at any time.
public class FplApi
{
    private readonly HttpClient _httpClient;
    private readonly FplCache _cache;
    private readonly FplHealth _health;
    private readonly TimeProvider _clock;
    private readonly int _leagueId;

    public FplApi(
        HttpClient httpClient,
        FplCache cache,
        FplHealth health,
        TimeProvider clock,
        FplSettings settings)
    {
        _httpClient = httpClient;
        _cache = cache;
        _health = health;
        _clock = clock;
        _leagueId = settings.LeagueId;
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

    // Everyone in our league. FPL sends two lists, 50 teams at a time: the
    // table, and the teams that joined since the last gameweek. Before the
    // season starts everybody is in the second one, so we read all its pages too.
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
                        $"api/leagues-classic/{_leagueId}/standings/" +
                        $"?page_standings={page}&page_new_entries={page}");

                    everyone.AddRange(response.Standings.Results);

                    everyone.AddRange(response.NewEntries.Results.Select(
                        newcomer => new FplLeagueStanding
                        {
                            EntryId = newcomer.EntryId,
                            EntryName = newcomer.EntryName,
                            PlayerName = $"{newcomer.FirstName} {newcomer.LastName}".Trim()
                        }));

                    // A page after the last one is simply empty.
                    hasNext = response.Standings.HasNext || response.NewEntries.HasNext;
                    page++;
                }
                while (hasNext);

                return everyone.DistinctBy(entry => entry.EntryId).ToList();
            },
            _ => TimeSpan.FromMinutes(5),
            cancellationToken);
    }

    // Is this team in our league, by its own page on FPL? Null when FPL did not
    // say in which leagues the team is.
    public async Task<bool?> IsInLeagueAsync(int entryId)
    {
        var team = await _cache.GetAsync(
            $"entry-{entryId}",
            () => GetAsync<FplEntryResponse>($"api/entry/{entryId}/"),
            _ => TimeSpan.FromMinutes(5));

        // Every FPL team is in a few leagues, so an empty list is a mistake.
        return team.Leagues?.Classic is { Count: > 0 } leagues
            ? leagues.Any(league => league.Id == _leagueId)
            : null;
    }

    public Task<List<FplFixture>> GetFixturesAsync(
        int gameweek,
        CancellationToken cancellationToken = default)
    {
        return _cache.GetAsync(
            $"fixtures-{gameweek}",
            () => GetAsync<List<FplFixture>>($"api/fixtures/?event={gameweek}"),
            fixtures => FixtureCacheTime.Get(fixtures, _clock.GetUtcNow()),
            cancellationToken);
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

    // Nobody can change their team after the deadline, so we ask once. FPL
    // changes the teams itself (automatic substitutions) after the last match,
    // so we ask once more then, and a last time when the gameweek is final.
    public Task<FplPicksResponse> GetPicksAsync(
        int entryId,
        int gameweek,
        SeasonInfo season)
    {
        var stage = season.FinalGameweeks.Contains(gameweek) ? "final"
            : season.LatestIsFinished ? "finished"
            : "open";

        return _cache.GetAsync(
            $"picks-{entryId}-{gameweek}-{stage}",
            async () =>
            {
                try
                {
                    return await GetAsync<FplPicksResponse>(
                        $"api/entry/{entryId}/event/{gameweek}/picks/");
                }
                catch (FplUnavailableException exception) when (IsNotFound(exception.InnerException))
                {
                    // No team in this gameweek. We remember that for a while,
                    // so 50 visitors do not ask for it 50 times.
                    return new FplPicksResponse();
                }
            },
            team => team.Picks.Count > 0 ? TimeSpan.FromDays(7) : TimeSpan.FromMinutes(10));
    }

    // What every player did in that gameweek. While a match is on we keep it
    // for about a minute, and everybody who visits shares that one answer.
    public async Task<FplLiveResponse> GetLiveAsync(int gameweek, bool isFinal)
    {
        // These say if a match is on. They are cached too.
        var fixtures = isFinal ? [] : await GetFixturesAsync(gameweek);

        return await _cache.GetAsync(
            $"live-{gameweek}-{isFinal}",
            async () =>
            {
                var live = await GetAsync<FplLiveResponse>($"api/event/{gameweek}/live/");

                live.FetchedAt = _clock.GetUtcNow();

                return live;
            },
            _ => isFinal
                // A final gameweek does not change, and people look back at it.
                ? TimeSpan.FromDays(7)
                : FixtureCacheTime.Get(fixtures, _clock.GetUtcNow()));
    }

    // The points as FPL has them right now, past our own memory.
    public Task<FplLiveResponse> GetFreshLiveAsync(int gameweek) =>
        GetAsync<FplLiveResponse>($"api/event/{gameweek}/live/");

    // Throws away what we remember about a final gameweek, so we ask again.
    public void Forget(int gameweek, SeasonInfo season, IEnumerable<int> entryIds)
    {
        _cache.Forget($"live-{gameweek}-{true}");

        foreach (var entryId in entryIds)
        {
            _cache.Forget($"picks-{entryId}-{gameweek}-final");
            _cache.Forget($"history-{entryId}-{season.LastFinalGameweek}");
        }
    }

    public static bool IsNotFound(Exception? exception) =>
        exception is HttpRequestException { StatusCode: System.Net.HttpStatusCode.NotFound };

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
        catch (HttpRequestException exception) when (IsNotFound(exception))
        {
            // FPL works, it just does not have this. For example the team of
            // someone who joined FPL later. That does not mean FPL is down.
            _health.Worked();

            throw new FplUnavailableException(path, exception);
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

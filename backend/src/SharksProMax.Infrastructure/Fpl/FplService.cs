

using Microsoft.Extensions.Caching.Memory;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl.Models;
using System.Net.Http.Json;

namespace SharksProMax.Infrastructure.Fpl;

public class FplService : IFplService
{
    private const string BootstrapCacheKey = "fpl-bootstrap";
    private const string LeaderboardCacheKey = "fpl-current-gameweek-leaderboard";
    private const string LeagueId = "1289160";

    private readonly HttpClient _httpClient;
    private readonly IMemoryCache _cache;

    public FplService(
        HttpClient httpClient,
        IMemoryCache cache)
    {
        _httpClient = httpClient;
        _cache = cache;
    }
    public async Task<GameweekStatusDto> GetCurrentGameweekAsync(
        CancellationToken cancellationToken = default)
    {
        var response = await GetBootstrapAsync(cancellationToken);

        var currentGameweek = response.Events
            .FirstOrDefault(e => e.IsCurrent);

        var nextGameweek = response.Events
            .FirstOrDefault(e => e.IsNext);

        // If the current gameweek is still being played,
        // it remains the active competition gameweek.
        if (currentGameweek is not null &&
            (!currentGameweek.Finished || !currentGameweek.DataChecked))
        {
            return MapGameweek(currentGameweek);
        }

        // Once the current gameweek is completely finished,
        // move the competition to the next gameweek.
        if (nextGameweek is not null)
        {
            return MapGameweek(nextGameweek);
        }

        // Fallback to the current gameweek if no next gameweek exists.
        if (currentGameweek is not null)
        {
            return MapGameweek(currentGameweek);
        }

        throw new InvalidOperationException(
            "Unable to determine the active FPL Gameweek.");
    }

    public async Task<IReadOnlyList<GameweekDto>> GetGameweeksAsync(
        CancellationToken cancellationToken = default)
    {
        var response = await GetBootstrapAsync(
            cancellationToken);

        return response.Events
            .Select(e => new GameweekDto
            {
                Id = e.Id,
                Name = $"Gameweek {e.Id}"
            })
            .ToList();
    }

    public async Task<EntryStatusDto> GetEntryStatusAsync(
        CancellationToken cancellationToken = default)
    {
        var response = await GetBootstrapAsync(
            cancellationToken);

        var now = DateTimeOffset.UtcNow;

        var currentGameweek = response.Events
            .FirstOrDefault(e => e.IsCurrent);

        var nextGameweek = response.Events
            .FirstOrDefault(e => e.IsNext);

        // A gameweek is currently in progress.
        // Entries for that gameweek are closed.
        if (currentGameweek is not null &&
            (!currentGameweek.Finished ||
             !currentGameweek.DataChecked))
        {
            return new EntryStatusDto
            {
                IsOpen = false,
                Status = "closed",
                GameweekId = currentGameweek.Id,
                DeadlineTime = currentGameweek.DeadlineTime,
                Message =
                    $"Gameweek {currentGameweek.Id} is currently in progress."
            };
        }

        // No next gameweek is available.
        if (nextGameweek is null)
        {
            return new EntryStatusDto
            {
                IsOpen = false,
                Status = "closed",
                Message = "Entries are currently closed."
            };
        }

        // The next gameweek is the one managers can enter.
        var entryDeadline = nextGameweek.DeadlineTime;

        // The deadline has passed.
        if (now >= entryDeadline)
        {
            return new EntryStatusDto
            {
                IsOpen = false,
                Status = "closed",
                GameweekId = nextGameweek.Id,
                DeadlineTime = entryDeadline,
                Message =
                    $"Entries for Gameweek {nextGameweek.Id} are closed."
            };
        }

        // Entries are available for the next gameweek.
        return new EntryStatusDto
        {
            IsOpen = true,
            Status = "open",
            GameweekId = nextGameweek.Id,
            DeadlineTime = entryDeadline,
            Message =
                $"Entries are open for Gameweek {nextGameweek.Id}."
        };
    }

    private async Task<FplBootstrapResponse> GetBootstrapAsync(
        CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(
                BootstrapCacheKey,
                out FplBootstrapResponse? cachedResponse)
            && cachedResponse is not null)
        {
            return cachedResponse;
        }

        var response =
            await _httpClient.GetFromJsonAsync<FplBootstrapResponse>(
                "api/bootstrap-static/",
                cancellationToken);

        if (response is null)
        {
            throw new InvalidOperationException(
                "Unable to retrieve FPL bootstrap data.");
        }

        _cache.Set(
    BootstrapCacheKey,
    response,
    TimeSpan.FromMinutes(5));

        return response;
    }


    //leaderboard

    public async Task<GameweekLeaderboardDto>
    GetCurrentGameweekLeaderboardAsync(
        CancellationToken cancellationToken = default)
    {
        var bootstrap = await GetBootstrapAsync(cancellationToken);

        var currentGameweek = bootstrap.Events
            .FirstOrDefault(e => e.IsCurrent);

        if (currentGameweek is null)
        {
            throw new InvalidOperationException(
                "Unable to determine the current FPL Gameweek.");
        }

        var leaderboardCacheKey =
            $"{LeaderboardCacheKey}-{currentGameweek.Id}";

        if (_cache.TryGetValue(
            leaderboardCacheKey,
            out GameweekLeaderboardDto? cachedLeaderboard)
            && cachedLeaderboard is not null)
        {
            return cachedLeaderboard;
        }

        var allStandings = new List<FplLeagueStanding>();

        var page = 1;
        var hasNext = true;

        DateTimeOffset lastUpdated = default;

        while (hasNext)
        {
            var response =
                await _httpClient.GetFromJsonAsync<FplLeagueStandingsResponse>(
                    $"api/leagues-classic/{LeagueId}/standings/" +
                    $"?page_new_entries=1&page_standings={page}",
                    cancellationToken);

            if (response?.Standings?.Results is null)
            {
                throw new InvalidOperationException(
                    "Unable to retrieve FPL league standings.");
            }

            if (lastUpdated == default)
            {
                lastUpdated = response.LastUpdatedData;
            }

            allStandings.AddRange(response.Standings.Results);

            hasNext = response.Standings.HasNext;
            page++;
        }

        var orderedStandings = allStandings
            .OrderByDescending(entry => entry.EventTotal)
            .ToList();


        // Fetch all managers' chip histories concurrently
        var managerChipTasks = orderedStandings.Select(async entry =>
        {
            var chips = await GetManagerChipsAsync(
                entry.EntryId,
                cancellationToken);

            var relevantChip = chips.FirstOrDefault(chip =>
                chip.Event == currentGameweek.Id &&
                (chip.Name == "3xc" || chip.Name == "bboost"));

            return new
            {
                EntryId = entry.EntryId,
                ChipUsed = relevantChip?.Name
            };
        });

        var managerChips = await Task.WhenAll(managerChipTasks);


        // Create fast lookup: EntryId -> ChipUsed
        var chipLookup = managerChips.ToDictionary(
            item => item.EntryId,
            item => item.ChipUsed);


        var leaderboard = new List<LeaderboardEntryDto>();

        var previousPoints = -1;
        var rank = 0;

        for (var index = 0; index < orderedStandings.Count; index++)
        {
            var entry = orderedStandings[index];

            if (entry.EventTotal != previousPoints)
            {
                rank = index + 1;
                previousPoints = entry.EventTotal;
            }

            leaderboard.Add(new LeaderboardEntryDto
            {
                Rank = rank,
                ManagerName = entry.PlayerName,
                TeamName = entry.EntryName,
                Points = entry.EventTotal,
                ChipUsed = chipLookup.GetValueOrDefault(entry.EntryId)
            });
        }

        var result = new GameweekLeaderboardDto
        {
            GameweekId = currentGameweek.Id,
            LastUpdated = lastUpdated,
            Entries = leaderboard
        };

        _cache.Set(
            leaderboardCacheKey,
            result,
            TimeSpan.FromMinutes(5));

        return result;
    }







    //helper functions

    private static GameweekStatusDto MapGameweek(FplEvent gameweek)
    {
        return new GameweekStatusDto
        {
            Id = gameweek.Id,
            DeadlineTime = gameweek.DeadlineTime,
            IsCurrent = gameweek.IsCurrent,
            IsNext = gameweek.IsNext,
            Finished = gameweek.Finished,
            DataChecked = gameweek.DataChecked
        };
    }

    private async Task<IReadOnlyList<FplChip>> GetManagerChipsAsync(
    int entryId,
    CancellationToken cancellationToken)
    {
        var response =
            await _httpClient.GetFromJsonAsync<FplManagerHistoryResponse>(
                $"api/entry/{entryId}/history/",
                cancellationToken);

        if (response is null)
        {
            throw new InvalidOperationException(
                $"Unable to retrieve history for entry {entryId}.");
        }

        return response.Chips;
    }
}





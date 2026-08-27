using Microsoft.Extensions.Caching.Memory;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl.Models;
using System.Net.Http.Json;

namespace SharksProMax.Infrastructure.Fpl;

public class FplService : IFplService
{
    private const string BootstrapCacheKey = "fpl-bootstrap";

    private readonly HttpClient _httpClient;
    private readonly IMemoryCache _cache;

    public FplService(
        HttpClient httpClient,
        IMemoryCache cache)
    {
        _httpClient = httpClient;
        _cache = cache;
    }

    public async Task<GameweekStatusDto> GetNextGameweekAsync(
    CancellationToken cancellationToken = default)
    {
        var response = await GetBootstrapAsync(
            cancellationToken);

        var nextGameweek = response.Events
            .FirstOrDefault(e => e.IsNext);

        if (nextGameweek is null)
        {
            throw new InvalidOperationException(
                "Unable to determine the next FPL Gameweek.");
        }

        return new GameweekStatusDto
        {
            Id = nextGameweek.Id,
            DeadlineTime = nextGameweek.DeadlineTime,
            IsCurrent = nextGameweek.IsCurrent,
            IsNext = nextGameweek.IsNext,
            Finished = nextGameweek.Finished,
            DataChecked = nextGameweek.DataChecked
        };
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
            TimeSpan.FromHours(1));

        return response;
    }


    public async Task<EntryStatusDto> GetEntryStatusAsync(
    CancellationToken cancellationToken = default)
    {
        var response = await GetBootstrapAsync(
            cancellationToken);

        var now = DateTimeOffset.UtcNow;

        var nextGameweek = response.Events
            .FirstOrDefault(e => e.IsNext);

        var currentGameweek = response.Events
            .FirstOrDefault(e => e.IsCurrent);

        // No upcoming gameweek
        if (nextGameweek is null)
        {
            return new EntryStatusDto
            {
                IsOpen = false,
                Status = "closed",
                Message = "Entries are currently closed."
            };
        }

        // Sharks Pro Max entries close 3 hours before
        // the official FPL deadline.
        var entryDeadline = nextGameweek.DeadlineTime.AddHours(-3);

        // Current gameweek has not finished completely yet.
        // The next gameweek exists, but entries are not open yet.
        if (currentGameweek is not null &&
            (!currentGameweek.Finished ||
             !currentGameweek.DataChecked))
        {
            return new EntryStatusDto
            {
                IsOpen = false,
                Status = "upcoming",
                GameweekId = nextGameweek.Id,
                DeadlineTime = entryDeadline,
                Message =
                    $"Entries for Gameweek {nextGameweek.Id} are not open yet."
            };
        }

        // Sharks Pro Max entry deadline has passed.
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

        // Entries are currently available.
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
}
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

    public async Task<int> GetNextGameweekAsync(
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

        return nextGameweek.Id;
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
}
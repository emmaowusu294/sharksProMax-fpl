using SharksProMax.Application.Fpl;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Infrastructure.Fpl.Models;
using System.Net.Http.Json;

namespace SharksProMax.Infrastructure.Fpl;

public class FplService : IFplService
{
    private readonly HttpClient _httpClient;

    public FplService(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<int> GetNextGameweekAsync(
        CancellationToken cancellationToken = default)
    {
        var response = await _httpClient.GetFromJsonAsync<FplBootstrapResponse>(
            "api/bootstrap-static/",
            cancellationToken);

        var nextGameweek = response?.Events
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
        var response = await _httpClient.GetFromJsonAsync<FplBootstrapResponse>(
            "api/bootstrap-static/",
            cancellationToken);

        if (response is null)
        {
            throw new InvalidOperationException(
                "Unable to retrieve FPL Gameweeks.");
        }

        return response.Events
        .Select(e => new GameweekDto
        {
            Id = e.Id,
            Name = $"Gameweek {e.Id}"
        })
        .ToList();
    }
}
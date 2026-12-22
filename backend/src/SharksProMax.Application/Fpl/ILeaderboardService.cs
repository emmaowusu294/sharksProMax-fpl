using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Application.Fpl;

public interface ILeaderboardService
{
    // The newest gameweek that has started.
    Task<GameweekLeaderboardDto> GetCurrentAsync(
        CancellationToken cancellationToken = default);

    Task<GameweekLeaderboardDto> GetForGameweekAsync(
        int gameweek,
        CancellationToken cancellationToken = default);
}

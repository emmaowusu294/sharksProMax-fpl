using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Application.Fpl;

public interface IFplService
{
    Task<GameweekStatusDto> GetCurrentGameweekAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GameweekDto>> GetGameweeksAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<FplLeagueManagerDto>> GetLeagueManagersAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<FixtureDto>> GetFixturesAsync(
        int gameweek,
        CancellationToken cancellationToken = default);
}

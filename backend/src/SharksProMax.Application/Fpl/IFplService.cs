using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Application.Fpl;

public interface IFplService
{
    Task<GameweekStatusDto> GetCurrentGameweekAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GameweekDto>> GetGameweeksAsync(
        CancellationToken cancellationToken = default);

    Task<EntryStatusDto> GetEntryStatusAsync(
        CancellationToken cancellationToken = default);

    Task<GameweekLeaderboardDto>
        GetCurrentGameweekLeaderboardAsync(
            CancellationToken cancellationToken = default);

    Task<FplLeagueManagerDto?> GetLeagueManagerByEntryIdAsync(
    int entryId,
    CancellationToken cancellationToken = default);

    Task<IReadOnlyList<FplLeagueManagerDto>>
    GetLeagueManagersAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<FixtureDto>> GetFixturesAsync(
    int gameweek,
    CancellationToken cancellationToken = default);
}
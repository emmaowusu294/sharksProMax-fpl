using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Application.Fpl;

public interface IFplService
{
    Task<GameweekStatusDto> GetNextGameweekAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GameweekDto>> GetGameweeksAsync(
        CancellationToken cancellationToken = default);

    Task<EntryStatusDto> GetEntryStatusAsync(
     CancellationToken cancellationToken = default);
}
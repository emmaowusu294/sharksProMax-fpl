using SharksProMax.Application.Fpl.DTOs;

namespace SharksProMax.Application.Fpl;

public interface IFplService
{
    Task<int> GetNextGameweekAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<GameweekDto>> GetGameweeksAsync(
        CancellationToken cancellationToken = default);
}
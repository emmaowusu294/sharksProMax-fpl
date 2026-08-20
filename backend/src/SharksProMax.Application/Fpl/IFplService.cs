namespace SharksProMax.Application.Fpl;

public interface IFplService
{
    Task<int> GetNextGameweekAsync(
        CancellationToken cancellationToken = default);
}
namespace SharksProMax.Application.Admin.Interfaces;

public interface IAdminCacheService
{
    void InvalidatePaymentOverview(int gameweekId);
}
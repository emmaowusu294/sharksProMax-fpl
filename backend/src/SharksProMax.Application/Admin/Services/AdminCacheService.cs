using Microsoft.Extensions.Caching.Memory;
using SharksProMax.Application.Admin.Interfaces;

namespace SharksProMax.Application.Admin.Services;

public class AdminCacheService : IAdminCacheService
{
    private readonly IMemoryCache _cache;

    public AdminCacheService(IMemoryCache cache)
    {
        _cache = cache;
    }

    public void InvalidatePaymentOverview(int gameweekId)
    {
        // The overview is cached per gameweek, so only invalidate
        // the gameweek whose payment data has changed.
        var cacheKey = $"admin:payment-overview:{gameweekId}";

        _cache.Remove(cacheKey);
    }
}
using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Admin.Interfaces;
using SharksProMax.Application.Admin.Services;

namespace SharksProMax.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(
        this IServiceCollection services)
    {
        services.AddScoped<IAdminAuthService, AdminAuthService>();

        return services;
    }
}

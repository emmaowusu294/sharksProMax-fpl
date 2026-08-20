using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Payments.Services;

namespace SharksProMax.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(
        this IServiceCollection services)
    {
        services.AddScoped<PaymentService>();

        return services;
    }
}
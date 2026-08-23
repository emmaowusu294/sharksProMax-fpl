using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SharksProMax.API.Notifications.Interfaces;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Payments.Interfaces;
using SharksProMax.Application.Payments.Services;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Notifications;
using SharksProMax.Infrastructure.Payments.Paystack;
using SharksProMax.Infrastructure.Persistence.Repositories;

namespace SharksProMax.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddHttpClient<IFplService, FplService>(client =>
        {
            client.BaseAddress = new Uri(
                "https://fantasy.premierleague.com/");
        });

        services.Configure<PaystackOptions>(
            configuration.GetSection("Paystack"));

        services.Configure<HubtelOptions>(
            configuration.GetSection("Hubtel"));

        services.AddHttpClient<IPaystackService, PaystackService>(
            (serviceProvider, client) =>
            {
                var options = serviceProvider
                    .GetRequiredService<IOptions<PaystackOptions>>()
                    .Value;

                client.BaseAddress = new Uri(options.BaseUrl);
            });

        services.AddScoped<ISmsService, MockSmsService>();

        //services.AddHttpClient<ISmsService, HubtelSmsService>(client =>
        //{
        //    client.BaseAddress = new Uri(
        //        "https://smsc.hubtel.com/");
        //});


        services.AddScoped<IPaymentRepository, PaymentRepository>();
        services.AddSingleton<PaystackSignatureValidator>();

        return services;
    }
}
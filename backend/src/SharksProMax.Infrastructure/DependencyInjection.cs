using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SharksProMax.Application.Fpl;
using SharksProMax.Application.Notifications.Interfaces;
using SharksProMax.Application.Participants.Interfaces;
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

        services.Configure<BmsOptions>(
            configuration.GetSection("Bms"));


        services.AddHttpClient<ISmsService, BmsSmsService>(client =>
        {
            client.BaseAddress = new Uri(
                "https://api.mnotify.com/");
        });

        services.AddHttpClient<IPaystackService, PaystackService>(
            (serviceProvider, client) =>
            {
                var options = serviceProvider
                    .GetRequiredService<IOptions<PaystackOptions>>()
                    .Value;

                client.BaseAddress = new Uri(options.BaseUrl);
            });


        services.AddScoped<IPaymentRepository, PaymentRepository>();

        services.AddScoped<ISharksParticipantRepository, SharksParticipantRepository>();

        services.AddSingleton<PaystackSignatureValidator>();

        return services;
    }
}
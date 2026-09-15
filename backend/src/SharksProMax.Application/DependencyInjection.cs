using FluentValidation;
using FluentValidation.AspNetCore;
using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Admin.Interfaces;
using SharksProMax.Application.Admin.Services;
using SharksProMax.Application.Common.Events;
using SharksProMax.Application.Common.PhoneNumbers;
using SharksProMax.Application.Payments.Events;
using SharksProMax.Application.Payments.Services;
using SharksProMax.Application.Payments.Validators;

namespace SharksProMax.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(
        this IServiceCollection services)
    {
        services.AddScoped<PaymentService>();

        services.AddScoped<
            IEventHandler<PaymentConfirmedEvent>,
            PaymentConfirmedEventHandler>();

        services.AddScoped<IEventPublisher, EventPublisher>();

        services.AddScoped<
            IPhoneNumberFormatter,
            PhoneNumberFormatter>();

        services.AddScoped<IAdminAuthService, AdminAuthService>();
        services.AddScoped<IAdminService, AdminService>();
        services.AddScoped<IAdminCacheService, AdminCacheService>();

        services.AddValidatorsFromAssemblyContaining<
            InitializePaymentRequestValidator>();

        services.AddFluentValidationAutoValidation();

        return services;
    }
}
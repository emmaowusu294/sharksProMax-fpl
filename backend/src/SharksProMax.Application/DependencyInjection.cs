using FluentValidation;
using FluentValidation.AspNetCore;
using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Application.Payments.Services;
using SharksProMax.Application.Payments.Validators;

namespace SharksProMax.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(
        this IServiceCollection services)
    {
        services.AddScoped<PaymentService>();

        services.AddValidatorsFromAssemblyContaining<
            InitializePaymentRequestValidator>();

        services.AddFluentValidationAutoValidation();

        return services;
    }
}
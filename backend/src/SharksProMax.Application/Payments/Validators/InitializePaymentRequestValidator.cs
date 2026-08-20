using FluentValidation;
using SharksProMax.Application.Payments.DTOs;

namespace SharksProMax.Application.Payments.Validators;

public class InitializePaymentRequestValidator
    : AbstractValidator<InitializePaymentRequest>
{
    public InitializePaymentRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty()
            .MaximumLength(150);

        RuleFor(x => x.FplTeamName)
            .NotEmpty()
            .MaximumLength(150);

        RuleFor(x => x.Email)
            .NotEmpty()
            .EmailAddress()
            .MaximumLength(254);

        RuleFor(x => x.CustomerPhone)
            .NotEmpty()
            .MaximumLength(30);
    }
}
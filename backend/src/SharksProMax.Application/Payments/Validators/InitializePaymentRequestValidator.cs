using FluentValidation;
using SharksProMax.Application.Common.PhoneNumbers;
using SharksProMax.Application.Payments.DTOs;

namespace SharksProMax.Application.Payments.Validators;

public class InitializePaymentRequestValidator
    : AbstractValidator<InitializePaymentRequest>
{
    public InitializePaymentRequestValidator(
        IPhoneNumberFormatter phoneNumberFormatter)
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
            .MaximumLength(30)
            .Must(phone =>
                phoneNumberFormatter.IsValid(phone))
            .WithMessage(
                "Please enter a valid Ghanaian phone number.");
    }
}
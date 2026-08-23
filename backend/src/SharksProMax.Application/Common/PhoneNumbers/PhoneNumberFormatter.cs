using PhoneNumbers;

namespace SharksProMax.Application.Common.PhoneNumbers;

public class PhoneNumberFormatter : IPhoneNumberFormatter
{
    private readonly PhoneNumberUtil _phoneNumberUtil;

    public PhoneNumberFormatter()
    {
        _phoneNumberUtil = PhoneNumberUtil.GetInstance();
    }

    public bool IsValid(
        string phoneNumber,
        string defaultRegion = "GH")
    {
        try
        {
            var parsedNumber = _phoneNumberUtil.Parse(
                phoneNumber,
                defaultRegion);

            return _phoneNumberUtil.IsValidNumber(parsedNumber);
        }
        catch (NumberParseException)
        {
            return false;
        }
    }

    public string FormatToE164(
        string phoneNumber,
        string defaultRegion = "GH")
    {
        var parsedNumber = _phoneNumberUtil.Parse(
            phoneNumber,
            defaultRegion);

        if (!_phoneNumberUtil.IsValidNumber(parsedNumber))
        {
            throw new ArgumentException(
                "The phone number is invalid.",
                nameof(phoneNumber));
        }

        return _phoneNumberUtil.Format(
            parsedNumber,
            PhoneNumberFormat.E164);
    }
}
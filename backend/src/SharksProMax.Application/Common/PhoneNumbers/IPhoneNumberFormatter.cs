namespace SharksProMax.Application.Common.PhoneNumbers;

public interface IPhoneNumberFormatter
{
    bool IsValid(
        string phoneNumber,
        string defaultRegion = "GH");

    string FormatToE164(
        string phoneNumber,
        string defaultRegion = "GH");
}
using Microsoft.Extensions.Options;
using System.Security.Cryptography;
using System.Text;

namespace SharksProMax.Infrastructure.Payments.Paystack;

public class PaystackSignatureValidator
{
    private readonly PaystackOptions _options;

    public PaystackSignatureValidator(
        IOptions<PaystackOptions> options)
    {
        _options = options.Value;
    }

    public bool IsValid(
        string payload,
        string signature)
    {
        using var hmac = new HMACSHA512(
            Encoding.UTF8.GetBytes(_options.SecretKey));

        var hash = hmac.ComputeHash(
            Encoding.UTF8.GetBytes(payload));

        var expectedSignature =
            Convert.ToHexString(hash).ToLowerInvariant();

        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expectedSignature),
            Encoding.UTF8.GetBytes(signature));
    }
}
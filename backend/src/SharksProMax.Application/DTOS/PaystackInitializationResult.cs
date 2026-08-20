namespace SharksProMax.Application.Payments.DTOs;

public class PaystackInitializationResult
{
    public string AuthorizationUrl { get; init; } = null!;

    public string AccessCode { get; init; } = null!;

    public string Reference { get; init; } = null!;
}
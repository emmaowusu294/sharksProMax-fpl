namespace SharksProMax.Application.Payments.DTOs;

public class PaystackVerificationResult
{
    public long PaystackId { get; init; }

    public string Status { get; init; } = null!;

    public int Amount { get; init; }

    public string Currency { get; init; } = null!;

    public string? Channel { get; init; }

    public DateTimeOffset? PaidAt { get; init; }

    public string Reference { get; init; } = null!;
}
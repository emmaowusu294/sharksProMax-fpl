namespace SharksProMax.Infrastructure.Payments.Paystack.Models;

public class PaystackInitializeRequest
{
    public string Email { get; set; } = null!;

    public string Amount { get; set; } = null!;

    public string Currency { get; set; } = "GHS";

    public string Reference { get; set; } = null!;
}
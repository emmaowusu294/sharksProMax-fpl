namespace SharksProMax.Infrastructure.Payments.Paystack;

public class PaystackOptions
{
    public string SecretKey { get; set; } = null!;

    public string BaseUrl { get; set; } = "https://api.paystack.co";
}
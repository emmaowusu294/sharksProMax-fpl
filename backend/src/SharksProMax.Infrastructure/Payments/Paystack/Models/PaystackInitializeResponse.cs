using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Payments.Paystack.Models;

public class PaystackInitializeResponse
{
    [JsonPropertyName("status")]
    public bool Status { get; set; }

    [JsonPropertyName("message")]
    public string Message { get; set; } = null!;

    [JsonPropertyName("data")]
    public PaystackInitializeData Data { get; set; } = null!;
}

public class PaystackInitializeData
{
    [JsonPropertyName("authorization_url")]
    public string AuthorizationUrl { get; set; } = null!;

    [JsonPropertyName("access_code")]
    public string AccessCode { get; set; } = null!;

    [JsonPropertyName("reference")]
    public string Reference { get; set; } = null!;
}
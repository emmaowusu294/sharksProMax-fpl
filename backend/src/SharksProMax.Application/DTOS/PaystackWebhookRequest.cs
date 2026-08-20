using System.Text.Json.Serialization;

namespace SharksProMax.Application.Payments.DTOs;

public class PaystackWebhookRequest
{
    [JsonPropertyName("event")]
    public string Event { get; set; } = null!;

    [JsonPropertyName("data")]
    public PaystackWebhookData Data { get; set; } = null!;
}

public class PaystackWebhookData
{
    [JsonPropertyName("reference")]
    public string Reference { get; set; } = null!;
}
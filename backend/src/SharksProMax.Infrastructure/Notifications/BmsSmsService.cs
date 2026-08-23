using Microsoft.Extensions.Options;
using System.Net.Http.Json;
using SharksProMax.Application.Notifications.Interfaces;
using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Notifications;

public class BmsSmsService : ISmsService
{
    private readonly HttpClient _httpClient;
    private readonly BmsOptions _options;

    public BmsSmsService(
        HttpClient httpClient,
        IOptions<BmsOptions> options)
    {
        _httpClient = httpClient;
        _options = options.Value;
    }

    public async Task SendAsync(
     string phoneNumber,
     string message,
     CancellationToken cancellationToken = default)
    {
        var request = new BmsSmsRequest
        {
            Recipient = [phoneNumber],
            Sender = _options.SenderId,
            Message = message,
            IsSchedule = false
        };




        var response = await _httpClient.PostAsJsonAsync(
            $"api/sms/quick?key={_options.ApiKey}",
            request,
            cancellationToken);

        var responseBody = await response.Content.ReadAsStringAsync(
                    cancellationToken);


        Console.WriteLine($"BMS HTTP Status: {(int)response.StatusCode}");
        Console.WriteLine($"BMS Response: {responseBody}");

        response.EnsureSuccessStatusCode();

        var result = await response.Content
            .ReadFromJsonAsync<BmsSmsResponse>(
                cancellationToken);

        if (result is null)
        {
            throw new InvalidOperationException(
                "BMS returned an empty response.");
        }

        if (!string.Equals(
            result.Status,
            "success",
            StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                $"BMS SMS failed: {result.Message ?? "Unknown error."}");
        }
    }

    private sealed class BmsSmsRequest
    {
        [JsonPropertyName("recipient")]
        public required string[] Recipient { get; init; }

        [JsonPropertyName("sender")]
        public required string Sender { get; init; }

        [JsonPropertyName("message")]
        public required string Message { get; init; }

        [JsonPropertyName("is_schedule")]
        public bool IsSchedule { get; init; } = false;
    }

    private sealed class BmsSmsResponse
    {
        [JsonPropertyName("status")]
        public string? Status { get; init; }

        [JsonPropertyName("code")]
        public int Code { get; init; }

        [JsonPropertyName("message")]
        public string? Message { get; init; }

        [JsonPropertyName("_id")]
        public string? Id { get; init; }
    }
}
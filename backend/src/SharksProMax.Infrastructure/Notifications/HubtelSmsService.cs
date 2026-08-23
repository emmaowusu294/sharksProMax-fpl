using Microsoft.Extensions.Options;
using SharksProMax.API.Notifications.Interfaces;
//using SharksProMax.Application.Notifications.Interfaces;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

namespace SharksProMax.Infrastructure.Notifications;

public class HubtelSmsService : ISmsService
{
    private readonly HttpClient _httpClient;
    private readonly HubtelOptions _options;

    public HubtelSmsService(
        HttpClient httpClient,
        IOptions<HubtelOptions> options)
    {
        _httpClient = httpClient;
        _options = options.Value;
    }

    public async Task SendAsync(
        string phoneNumber,
        string message,
        CancellationToken cancellationToken = default)
    {
        var credentials =
            $"{_options.ClientId}:{_options.ClientSecret}";

        var encodedCredentials = Convert.ToBase64String(
            Encoding.UTF8.GetBytes(credentials));

        _httpClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue(
                "Basic",
                encodedCredentials);

        var payload = new
        {
            from = _options.SenderId,
            to = phoneNumber,
            content = message
        };

        var response = await _httpClient.PostAsJsonAsync(
            "v1/messages/send",
            payload,
            cancellationToken);

        response.EnsureSuccessStatusCode();
    }
}
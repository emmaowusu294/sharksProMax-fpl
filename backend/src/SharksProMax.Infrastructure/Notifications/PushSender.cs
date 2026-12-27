using System.Buffers.Text;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Notifications;

// What the phone shows. Url is a page of our own website, such as "/table".
public record PushMessage(string Title, string Body, string Url, string Tag);

public enum PushResult
{
    Sent,

    // The phone does not exist any more, or its owner blocked us.
    Gone,

    // They clearly said no, so the phone did not get it. We may try again.
    Refused,

    // No answer. Maybe it arrived, so we never try again.
    Silent
}

// Hands one message to Google, Apple, Mozilla or Microsoft.
public class PushSender
{
    private static readonly TimeSpan ShortPause = TimeSpan.FromSeconds(2);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly HttpClient _http;
    private readonly PushSettings _settings;
    private readonly ILogger<PushSender> _logger;

    public PushSender(HttpClient http, PushSettings settings, ILogger<PushSender> logger)
    {
        _http = http;
        _settings = settings;
        _logger = logger;
    }

    // keepFor: how long they may wait for a phone that is off.
    // kind: what sort of message it is, only for the log.
    public async Task<PushResult> SendAsync(
        PushPhone phone, PushMessage message, string kind, TimeSpan keepFor, CancellationToken cancellationToken)
    {
        try
        {
            var status = await PostAsync(phone, message, kind, keepFor, cancellationToken);

            // They clearly said "not now", so they did not take it. Asking once
            // more cannot make it arrive twice. After silence we never ask again.
            if (status == HttpStatusCode.TooManyRequests || (int)status >= 500)
            {
                await Task.Delay(ShortPause, cancellationToken);
                status = await PostAsync(phone, message, kind, keepFor, cancellationToken);
            }

            return status switch
            {
                HttpStatusCode.NotFound or HttpStatusCode.Gone => PushResult.Gone,
                _ when (int)status is >= 200 and < 300 => PushResult.Sent,
                _ => PushResult.Refused
            };
        }
        catch (Exception problem) when (!cancellationToken.IsCancellationRequested)
        {
            // Only the sort of problem. The full text can have the address in it.
            _logger.LogWarning("No answer from a push service for {Kind}: {Problem}", kind, problem.GetType().Name);
        }

        return PushResult.Silent;
    }

    private async Task<HttpStatusCode> PostAsync(
        PushPhone phone, PushMessage message, string kind, TimeSpan keepFor, CancellationToken cancellationToken)
    {
        var address = new Uri(phone.Endpoint);
        var body = PushEncryption.Lock(
            JsonSerializer.SerializeToUtf8Bytes(message, Json),
            Base64Url.DecodeFromChars(phone.PublicKey),
            Base64Url.DecodeFromChars(phone.Secret));

        using var request = new HttpRequestMessage(HttpMethod.Post, address)
        {
            Content = new ByteArrayContent(body)
        };
        request.Content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        request.Content.Headers.ContentEncoding.Add("aes128gcm");
        request.Headers.Add("TTL", $"{(int)Math.Max(60, keepFor.TotalSeconds)}");
        request.Headers.Add("Urgency", "high");
        request.Headers.TryAddWithoutValidation("Authorization",
            $"vapid t={Sign(address)}, k={_settings.PublicKey}");

        using var response = await _http.SendAsync(request, cancellationToken);

        // Every answer, also a good one. Never the address, because it is private.
        _logger.Log(response.IsSuccessStatusCode ? LogLevel.Information : LogLevel.Warning,
            "A push service answered {Status} for {Kind}", (int)response.StatusCode, kind);

        return response.StatusCode;
    }

    // Our signature, so they know who sends this. They compare the time with the
    // real one, so this is the only place that does not use our own clock.
    private string Sign(Uri address)
    {
        var claims = JsonSerializer.Serialize(new
        {
            aud = address.GetLeftPart(UriPartial.Authority),
            exp = DateTimeOffset.UtcNow.AddHours(12).ToUnixTimeSeconds(),
            sub = PushSettings.Contact
        });
        var text = $"{Write("""{"typ":"JWT","alg":"ES256"}""")}.{Write(claims)}";

        using var key = PushSettings.OpenKey(_settings.PublicKey, _settings.PrivateKey);
        var signature = key.SignData(Encoding.ASCII.GetBytes(text), HashAlgorithmName.SHA256);

        return $"{text}.{Base64Url.EncodeToString(signature)}";
    }

    private static string Write(string text) => Base64Url.EncodeToString(Encoding.UTF8.GetBytes(text));
}

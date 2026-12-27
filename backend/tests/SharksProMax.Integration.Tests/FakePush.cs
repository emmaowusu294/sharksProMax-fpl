using System.Buffers.Text;
using System.Collections.Concurrent;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using SharksProMax.Infrastructure.Notifications;

namespace SharksProMax.Integration.Tests;

public record Arrived(DateTimeOffset At, FakePhone Phone, PushMessage Message, int KeepSeconds);

// A phone with its own keys, as a browser makes them.
public class FakePhone
{
    private readonly ECDiffieHellman _key = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
    private readonly byte[] _secret = RandomNumberGenerator.GetBytes(16);

    public string Endpoint { get; } = $"https://fcm.googleapis.com/fcm/send/{Guid.NewGuid():N}";
    public string PublicKey => Base64Url.EncodeToString(Point);
    public string Secret => Base64Url.EncodeToString(_secret);

    private byte[] Point => PushEncryption.WritePoint(_key.ExportParameters(false));

    // Opens a message like a real phone does.
    public string Open(byte[] body)
    {
        var salt = body[..16];
        var ourPoint = body[21..86];
        using var ours = PushEncryption.OpenPhoneKey(ourPoint);

        var shared = _key.DeriveRawSecretAgreement(ours.PublicKey);
        var start = HKDF.DeriveKey(HashAlgorithmName.SHA256, shared, 32, _secret, [.. "WebPush: info\0"u8, .. Point, .. ourPoint]);
        var key = HKDF.DeriveKey(HashAlgorithmName.SHA256, start, 16, salt, "Content-Encoding: aes128gcm\0"u8.ToArray());
        var nonce = HKDF.DeriveKey(HashAlgorithmName.SHA256, start, 12, salt, "Content-Encoding: nonce\0"u8.ToArray());

        var text = new byte[body.Length - 86 - 16];
        using var aes = new AesGcm(key, 16);
        aes.Decrypt(nonce, body[86..^16], body[^16..], text);

        return Encoding.UTF8.GetString(text[..^1]);
    }
}

// Pretends to be the push service of Google, so tests never reach a real phone.
public class FakePush : HttpMessageHandler
{
    private static readonly ECDsa Key = ECDsa.Create(ECCurve.NamedCurves.nistP256);

    public static string PublicKey { get; } =
        Base64Url.EncodeToString(PushEncryption.WritePoint(Key.ExportParameters(false)));
    public static string PrivateKey { get; } = Base64Url.EncodeToString(Key.ExportParameters(true).D);

    private readonly ConcurrentDictionary<string, FakePhone> _phones = new();

    public ConcurrentQueue<Arrived> Messages { get; } = new();
    public DateTimeOffset Now { get; set; }
    public TimeSpan Wait { get; set; } = TimeSpan.Zero;

    // These answers come first, one for each call.
    public ConcurrentQueue<HttpStatusCode> Answers { get; } = new();
    public ConcurrentBag<string> Gone { get; } = [];
    public int Calls;

    public FakePhone MakePhone()
    {
        var phone = new FakePhone();
        _phones[phone.Endpoint] = phone;
        return phone;
    }

    // Takes everything that arrived since the last time.
    public List<Arrived> Take()
    {
        var all = Messages.ToList();
        Messages.Clear();
        return all;
    }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref Calls);
        await Task.Delay(Wait, cancellationToken);

        if (Answers.TryDequeue(out var answer))
        {
            return new HttpResponseMessage(answer);
        }

        var address = request.RequestUri!.ToString();

        if (Gone.Contains(address) || !_phones.TryGetValue(address, out var phone))
        {
            return new HttpResponseMessage(HttpStatusCode.Gone);
        }

        CheckSignature(request);

        var text = phone.Open(await request.Content!.ReadAsByteArrayAsync(cancellationToken));
        Messages.Enqueue(new Arrived(
            Now, phone,
            JsonSerializer.Deserialize<PushMessage>(text, JsonSerializerOptions.Web)!,
            int.Parse(request.Headers.GetValues("TTL").Single())));

        return new HttpResponseMessage(HttpStatusCode.Created);
    }

    private static void CheckSignature(HttpRequestMessage request)
    {
        var value = request.Headers.GetValues("Authorization").Single();
        var token = value.Split("t=")[1].Split(',')[0];
        var parts = token.Split('.');
        var claims = JsonDocument.Parse(Base64Url.DecodeFromChars(parts[1])).RootElement;

        Assert.EndsWith($"k={PublicKey}", value);
        Assert.Equal("https://fcm.googleapis.com", claims.GetProperty("aud").GetString());
        Assert.InRange(claims.GetProperty("exp").GetInt64(),
            DateTimeOffset.UtcNow.ToUnixTimeSeconds(), DateTimeOffset.UtcNow.AddHours(24).ToUnixTimeSeconds());
        Assert.True(Key.VerifyData(Encoding.ASCII.GetBytes($"{parts[0]}.{parts[1]}"),
            Base64Url.DecodeFromChars(parts[2]), HashAlgorithmName.SHA256));
    }
}

// Pretends to be our website, which writes the stories.
public class FakeWebsite : HttpMessageHandler
{
    public bool IsDown { get; set; }
    public List<StoryOffer> Stories { get; set; } = [];
    public ConcurrentQueue<string> Questions { get; } = new();

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Assert.Equal("/push-stories", request.RequestUri!.AbsolutePath);
        Assert.Equal(TestApi.ProxySecret, request.Headers.GetValues(StoryDesk.KeyHeader).Single());

        var question = await request.Content!.ReadAsStringAsync(cancellationToken);
        Questions.Enqueue(question);

        if (IsDown)
        {
            return new HttpResponseMessage(HttpStatusCode.ServiceUnavailable);
        }

        var teams = JsonDocument.Parse(question).RootElement.GetProperty("teams")
            .EnumerateArray().ToDictionary(team => team.GetInt32().ToString(), _ => Stories);

        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(JsonSerializer.Serialize(new { teams }, JsonSerializerOptions.Web), Encoding.UTF8, "application/json")
        };
    }
}

// Remembers every log line, so a test can check that nothing private is in it.
public sealed class TestLog : ILoggerProvider, ILogger
{
    public ConcurrentQueue<string> Lines { get; } = new();

    public ILogger CreateLogger(string categoryName) => this;
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(LogLevel logLevel) => true;
    public void Dispose() { }

    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
        Lines.Enqueue($"{formatter(state, exception)} {exception}");
}

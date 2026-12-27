using System.Buffers.Text;
using System.Security.Cryptography;
using Microsoft.Extensions.Configuration;

namespace SharksProMax.Infrastructure.Notifications;

public enum PushMode
{
    // Nothing is sent, and nobody sees anything about notifications.
    Off,

    // Only the phones of admins.
    Admin,

    // Every phone that said yes.
    Everyone
}

// The one switch for notifications is Notifications__Mode on Azure. The two keys
// prove to Google and Apple that a message comes from us.
public class PushSettings
{
    private const string LiveWebsite = "https://sharkspromax.vercel.app";

    public PushSettings(IConfiguration configuration, bool isDevelopment)
    {
        // A word we do not know must never send anything, so it means Off.
        Mode = Enum.TryParse<PushMode>(configuration["Notifications:Mode"]?.Trim(), ignoreCase: true, out var mode)
            && Enum.IsDefined(mode) ? mode : PushMode.Off;

        PublicKey = configuration["Notifications:PublicKey"]?.Trim() ?? "";
        PrivateKey = configuration["Notifications:PrivateKey"]?.Trim() ?? "";
        HasKeys = FitTogether(PublicKey, PrivateKey);
        IsDevelopment = isDevelopment;

        // The stories come from here. A laptop never asks the live website.
        Website = new Uri(configuration["Notifications:Website"]
            ?? (isDevelopment ? "http://localhost:3000" : LiveWebsite));
    }

    public PushMode Mode { get; }

    public string PublicKey { get; }

    public string PrivateKey { get; }

    public Uri Website { get; }

    public bool IsDevelopment { get; }

    public bool HasKeys { get; }

    // The background work looks for the tables and writes the answer here.
    public volatile bool HasTables = true;

    public bool IsWorking => Mode != PushMode.Off && HasKeys && HasTables;

    // In plain words for the admin page. Null when all is well.
    public string? Problem =>
        Mode == PushMode.Off ? null
        : !HasKeys ? "The keys are missing or do not belong together."
        : !HasTables ? "The new tables are not in the database yet."
        : null;

    // Who we are, for Google and Apple. They want a real address here.
    public static string Contact => LiveWebsite;

    // Makes the key that signs. Throws when the two halves are not a pair.
    public static ECDsa OpenKey(string publicKey, string privateKey)
    {
        var point = Base64Url.DecodeFromChars(publicKey);

        if (point.Length != 65 || point[0] != 4)
        {
            throw new CryptographicException("Not a public key");
        }

        return ECDsa.Create(new ECParameters
        {
            Curve = ECCurve.NamedCurves.nistP256,
            D = Base64Url.DecodeFromChars(privateKey),
            Q = new ECPoint { X = point[1..33], Y = point[33..] }
        });
    }

    private static bool FitTogether(string publicKey, string privateKey)
    {
        try
        {
            using var signer = OpenKey(publicKey, privateKey);
            using var reader = ECDsa.Create(signer.ExportParameters(includePrivateParameters: false));
            byte[] text = [1, 2, 3];

            return reader.VerifyData(text, signer.SignData(text, HashAlgorithmName.SHA256), HashAlgorithmName.SHA256);
        }
        catch (Exception problem) when (problem is CryptographicException or FormatException or ArgumentException)
        {
            return false;
        }
    }
}

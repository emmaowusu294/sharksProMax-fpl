using System.Buffers.Text;
using System.Security.Cryptography;

namespace SharksProMax.Infrastructure.Notifications;

// Checks what a phone sends us before we save it. Without this, somebody could
// make our API call any address they like.
public static class PushAddress
{
    // Google (Chrome, Samsung and others), and the second Google address that
    // Chrome Beta and Brave use.
    private static readonly HashSet<string> Hosts = ["fcm.googleapis.com", "jmt17.google.com"];

    // Apple, Firefox and Edge have many computers with names that end like this.
    private static readonly string[] Endings =
        [".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"];

    public static bool IsReal(string? endpoint) =>
        endpoint is { Length: <= 1000 }
        && Uri.TryCreate(endpoint, UriKind.Absolute, out var address)
        && address.Scheme == Uri.UriSchemeHttps
        && address.IsDefaultPort
        && address.UserInfo.Length == 0
        && address.AbsolutePath.Length > 1
        && (Hosts.Contains(address.Host) || Endings.Any(address.Host.EndsWith));

    public static bool AreKeys(string? publicKey, string? secret)
    {
        try
        {
            if (publicKey is not { Length: <= 100 } || secret is not { Length: <= 30 }
                || Base64Url.DecodeFromChars(secret).Length != 16)
            {
                return false;
            }

            // Only a real point on the curve can be opened.
            using var key = PushEncryption.OpenPhoneKey(Base64Url.DecodeFromChars(publicKey));
            return true;
        }
        catch (Exception problem) when (problem is CryptographicException or FormatException or ArgumentException)
        {
            return false;
        }
    }
}

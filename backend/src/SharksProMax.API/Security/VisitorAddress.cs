using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace SharksProMax.API.Security;

// Works out who is really trying to log in.
//
// Normal route: visitor -> our website on Vercel -> this API on Azure.
// Azure only sees Vercel, so our website passes on the visitor's address in a
// header. Anyone can send a header, so we only believe it when it comes with
// a secret key that only our website and this API know.
public static class VisitorAddress
{
    public const string KeyHeader = "X-Sharks-Proxy-Key";
    public const string AddressHeader = "X-Sharks-Visitor-Address";

    public static string Get(HttpContext context, string? proxySecret)
    {
        var headers = context.Request.Headers;

        if (IsCorrectKey(headers[KeyHeader], proxySecret) &&
            IPAddress.TryParse(headers[AddressHeader], out var visitor))
        {
            return Simplify(visitor);
        }

        // No valid key: use the address that connected to Azure.
        // A fake header changes nothing here.
        var connection = context.Connection.RemoteIpAddress;

        return connection is null ? "unknown" : Simplify(connection);
    }

    private static bool IsCorrectKey(string? sent, string? secret)
    {
        if (string.IsNullOrEmpty(sent) || string.IsNullOrEmpty(secret))
        {
            return false;
        }

        // Takes the same time for right and wrong keys, so nobody can
        // guess the key from how fast we answer.
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(sent),
            Encoding.UTF8.GetBytes(secret));
    }

    private static string Simplify(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            return address.ToString();
        }

        // One home gets a huge block of IPv6 addresses. The first half is the
        // same for the whole home, so we use only that part. Otherwise someone
        // could get new tries by switching address.
        return Convert.ToHexString(address.GetAddressBytes(), 0, 8);
    }
}

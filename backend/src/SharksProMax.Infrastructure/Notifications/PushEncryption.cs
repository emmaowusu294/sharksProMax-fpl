using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace SharksProMax.Infrastructure.Notifications;

// Locks a message so that only one phone can read it. Google and Apple carry it,
// but they cannot see what is inside. The steps are the web standard RFC 8291,
// and a test checks them with the example in that standard.
public static class PushEncryption
{
    private const int PointLength = 65;
    private const int SaltLength = 16;
    private const int TagLength = 16;
    private const int RecordSize = 4096;

    public static byte[] Lock(byte[] text, byte[] phoneKey, byte[] phoneSecret)
    {
        // A new key and new salt for every message.
        using var ourKey = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);

        return Lock(text, phoneKey, phoneSecret, ourKey, RandomNumberGenerator.GetBytes(SaltLength));
    }

    public static byte[] Lock(
        byte[] text, byte[] phoneKey, byte[] phoneSecret, ECDiffieHellman ourKey, byte[] salt)
    {
        using var theirs = OpenPhoneKey(phoneKey);
        var ourPoint = WritePoint(ourKey.ExportParameters(includePrivateParameters: false));

        // Both sides can work out this secret, and nobody in between can.
        var shared = ourKey.DeriveRawSecretAgreement(theirs.PublicKey);
        var start = HKDF.DeriveKey(HashAlgorithmName.SHA256, shared, 32, phoneSecret,
            [.. "WebPush: info\0"u8, .. phoneKey, .. ourPoint]);
        var key = HKDF.DeriveKey(HashAlgorithmName.SHA256, start, 16, salt,
            Encoding.ASCII.GetBytes("Content-Encoding: aes128gcm\0"));
        var nonce = HKDF.DeriveKey(HashAlgorithmName.SHA256, start, 12, salt,
            Encoding.ASCII.GetBytes("Content-Encoding: nonce\0"));

        // The 2 says: this is the last piece.
        byte[] open = [.. text, 2];
        var closed = new byte[open.Length];
        var tag = new byte[TagLength];
        using var aes = new AesGcm(key, TagLength);
        aes.Encrypt(nonce, open, closed, tag);

        var size = new byte[4];
        BinaryPrimitives.WriteInt32BigEndian(size, RecordSize);

        return [.. salt, .. size, PointLength, .. ourPoint, .. closed, .. tag];
    }

    public static ECDiffieHellman OpenPhoneKey(byte[] point)
    {
        if (point.Length != PointLength || point[0] != 4)
        {
            throw new CryptographicException("Not a public key");
        }

        return ECDiffieHellman.Create(new ECParameters
        {
            Curve = ECCurve.NamedCurves.nistP256,
            Q = new ECPoint { X = point[1..33], Y = point[33..] }
        });
    }

    public static byte[] WritePoint(ECParameters key) => [4, .. key.Q.X!, .. key.Q.Y!];
}

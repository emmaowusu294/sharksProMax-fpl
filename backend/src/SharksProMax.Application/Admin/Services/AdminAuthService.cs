using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;
using SharksProMax.Application.Admin.Interfaces;

namespace SharksProMax.Application.Admin.Services
{
    public class AdminAuthService : IAdminAuthService
    {
        private readonly IConfiguration _configuration;

        public AdminAuthService(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        /// <summary>
        /// Verifies the supplied admin access code against the configured secret.
        /// </summary>
        public bool VerifyAdminCode(string accessCode)
        {
            // Read the expected admin code from configuration.
            // Locally, this comes from User Secrets.
            // In production, this will come from Azure configuration.
            string? expectedCode = _configuration["Admin:AccessCode"];

            // Fail closed if either the configured code or supplied code is missing.
            if (string.IsNullOrEmpty(expectedCode) ||
                string.IsNullOrEmpty(accessCode))
            {
                return false;
            }

            // Compare the secrets using a fixed-time comparison rather than
            // normal string equality to avoid timing-based comparisons.
            byte[] expectedBytes = Encoding.UTF8.GetBytes(expectedCode);
            byte[] providedBytes = Encoding.UTF8.GetBytes(accessCode);

            return CryptographicOperations.FixedTimeEquals(
                expectedBytes,
                providedBytes);
        }
    }
}
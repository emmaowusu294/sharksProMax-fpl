namespace SharksProMax.Application.Admin.Interfaces
{
    public interface IAdminAuthService
    {
        /// <summary>
        /// Verifies whether the supplied access code matches the configured admin code.
        /// </summary>
        bool VerifyAdminCode(string accessCode);
    }
}
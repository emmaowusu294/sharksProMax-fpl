namespace SharksProMax.Application.Admin.Interfaces
{
    public interface IAdminAuthService
    {
        // Checks the code the admin typed against the secret one.
        bool VerifyAdminCode(string accessCode);
    }
}
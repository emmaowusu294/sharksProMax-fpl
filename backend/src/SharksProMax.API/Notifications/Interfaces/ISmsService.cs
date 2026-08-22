namespace SharksProMax.API.Notifications.Interfaces
{
    public interface ISmsService
    {

        //Interface of the sms service
        Task SendAsync(
            string phoneNumber,
            string message,
            CancellationToken cancellationToken = default);
            
    }
}

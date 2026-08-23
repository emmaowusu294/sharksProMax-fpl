namespace SharksProMax.Application.Notifications.Interfaces
{
    public interface ISmsService
    {

        //Interface of the sms service for abstraction
        Task SendAsync(
            string phoneNumber,
            string message,
            CancellationToken cancellationToken = default);
            
    }
}

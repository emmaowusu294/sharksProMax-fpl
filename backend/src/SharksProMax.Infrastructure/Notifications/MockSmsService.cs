using Microsoft.Extensions.Logging;
using SharksProMax.Application.Notifications.Interfaces;
//using SharksProMax.Application.Notifications.Interfaces;

namespace SharksProMax.Infrastructure.Notifications;

public class MockSmsService : ISmsService
{
    private readonly ILogger<MockSmsService> _logger;

    public MockSmsService(ILogger<MockSmsService> logger)
    {
        _logger = logger;
    }

    public Task SendAsync(
        string phoneNumber,
        string message,
        CancellationToken cancellationToken = default)
    {
        _logger.LogInformation(
            "[MOCK SMS] To: {PhoneNumber} | Message: {Message}",
            phoneNumber,
            message);

        return Task.CompletedTask;
    }
}
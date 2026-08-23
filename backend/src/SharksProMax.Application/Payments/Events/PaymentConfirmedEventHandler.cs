using SharksProMax.Application.Notifications.Interfaces;
using SharksProMax.Application.Common.Events;
//using SharksProMax.Application.Notifications.Interfaces;

namespace SharksProMax.Application.Payments.Events;

public class PaymentConfirmedEventHandler
    : IEventHandler<PaymentConfirmedEvent>
{
    private readonly ISmsService _smsService;

    public PaymentConfirmedEventHandler(ISmsService smsService)
    {
        _smsService = smsService;
    }

    public async Task HandleAsync(
        PaymentConfirmedEvent @event,
        CancellationToken cancellationToken = default)
    {
        var message =
            $"Sharks Pro Max: Payment confirmed! " +
            $"GHS {@event.Amount / 100.0:F2} received for " +
            $"Gameweek {@event.Gameweek}. " +
            $"FPL Team: {@event.FplTeamName}. Good luck!";

        await _smsService.SendAsync(
            @event.PhoneNumber,
            message,
            cancellationToken);
    }
}
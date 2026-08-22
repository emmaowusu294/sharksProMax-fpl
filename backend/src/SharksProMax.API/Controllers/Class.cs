using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Common.Events;
using SharksProMax.Application.Payments.Events;

namespace SharksProMax.Api.Controllers;

[ApiController]
[Route("api/test")]
public class TestController : ControllerBase
{
    private readonly IEventHandler<PaymentConfirmedEvent>
        _paymentConfirmedEventHandler;

    public TestController(
        IEventHandler<PaymentConfirmedEvent> paymentConfirmedEventHandler)
    {
        _paymentConfirmedEventHandler = paymentConfirmedEventHandler;
    }

    [HttpPost("sms")]
    public async Task<IActionResult> TestSms(
        CancellationToken cancellationToken)
    {
        var paymentConfirmedEvent = new PaymentConfirmedEvent(
            Guid.NewGuid(),
            "Emmanuel",
            "4Ts FC",
            "+233241234567",
            500,
            2,
            "SP-TEST-123");

        await _paymentConfirmedEventHandler.HandleAsync(
            paymentConfirmedEvent,
            cancellationToken);

        return Ok(new
        {
            message = "Mock SMS triggered successfully."
        });
    }
}
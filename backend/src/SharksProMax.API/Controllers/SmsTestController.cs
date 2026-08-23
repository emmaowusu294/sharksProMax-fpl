using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Notifications.Interfaces;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/sms-test")]
public class SmsTestController : ControllerBase
{
    private readonly ISmsService _smsService;

    public SmsTestController(ISmsService smsService)
    {
        _smsService = smsService;
    }

    [HttpPost]
    public async Task<IActionResult> SendTestSms(
        CancellationToken cancellationToken)
    {
        await _smsService.SendAsync(
            "0536746852",
            "Sharks Pro Max SMS test. If you received this, BMS integration is working!",
            cancellationToken);

        return Ok(new
        {
            message = "SMS request completed."
        });
    }
}
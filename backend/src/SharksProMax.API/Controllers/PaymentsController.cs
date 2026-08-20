using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Payments.DTOs;
using SharksProMax.Application.Payments.Services;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/payments")]
public class PaymentsController : ControllerBase
{
    private readonly PaymentService _paymentService;

    public PaymentsController(PaymentService paymentService)
    {
        _paymentService = paymentService;
    }

    [HttpPost]
    public async Task<IActionResult> InitializePayment(
        InitializePaymentRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _paymentService.InitializePaymentAsync(
            request,
            cancellationToken);

        return Ok(result);
    }
}
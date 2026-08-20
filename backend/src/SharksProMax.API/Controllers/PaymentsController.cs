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

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PaymentSummaryDto>>> GetPayments(
    [FromQuery] int? gameweek,
    CancellationToken cancellationToken)
    {
        var payments = await _paymentService.GetPaymentsAsync(
            gameweek,
            cancellationToken);

        return Ok(payments);
    }

    [HttpGet("{reference}")]
    public async Task<IActionResult> GetPayment(
     string reference,
     CancellationToken cancellationToken)
    {
        var payment = await _paymentService.GetPaymentByReferenceAsync(
            reference,
            cancellationToken);

        if (payment is null)
        {
            return NotFound();
        }

        return Ok(payment);
    }
}
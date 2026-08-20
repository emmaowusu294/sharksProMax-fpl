using Microsoft.AspNetCore.Mvc;
using SharksProMax.Application.Payments.DTOs;
using SharksProMax.Application.Payments.Services;
using SharksProMax.Infrastructure.Payments.Paystack;
using System.Text.Json;

namespace SharksProMax.API.Controllers;

[ApiController]
[Route("api/webhooks/paystack")]
public class PaystackWebhookController : ControllerBase
{
    private readonly PaymentService _paymentService;
    private readonly PaystackSignatureValidator _signatureValidator;

    public PaystackWebhookController(
        PaymentService paymentService,
        PaystackSignatureValidator signatureValidator)
    {
        _paymentService = paymentService;
        _signatureValidator = signatureValidator;
    }

    [HttpPost]
    public async Task<IActionResult> HandleWebhook(
        CancellationToken cancellationToken)
    {

        Console.WriteLine("🔥 PAYSTACK WEBHOOK HIT 🔥");

        Request.EnableBuffering();

        using var reader = new StreamReader(Request.Body);

        var rawBody = await reader.ReadToEndAsync(cancellationToken);

        Request.Body.Position = 0;

       

        var signature = Request.Headers["x-paystack-signature"].FirstOrDefault();

        Console.WriteLine($"Signature received: {!string.IsNullOrWhiteSpace(signature)}");

        if (string.IsNullOrWhiteSpace(signature))
        {
            return Unauthorized();
        }

        if (!_signatureValidator.IsValid(rawBody, signature))
        {
            Console.WriteLine("❌ INVALID PAYSTACK SIGNATURE");
            return Unauthorized();
        }

        Console.WriteLine("✅ PAYSTACK SIGNATURE VALID");

        var webhook = JsonSerializer.Deserialize<PaystackWebhookRequest>(
            rawBody);

        if (webhook is null)
        {
            Console.WriteLine("❌ WEBHOOK DESERIALIZATION FAILED");
            return BadRequest();
        }

        Console.WriteLine($"Webhook event: {webhook.Event}");
        Console.WriteLine($"Webhook reference: {webhook.Data.Reference}");

        if (webhook.Event == "charge.success")
        {
            Console.WriteLine(
                $"🔥 CHARGE SUCCESS: {webhook.Data.Reference}");

            await _paymentService.ConfirmPaymentAsync(
                webhook.Data.Reference,
                cancellationToken);

            Console.WriteLine("🔥 PAYMENT CONFIRMATION FINISHED 🔥");
        }

        return Ok();
    }
}
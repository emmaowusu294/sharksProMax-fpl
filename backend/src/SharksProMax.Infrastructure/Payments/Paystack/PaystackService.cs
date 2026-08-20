using Microsoft.EntityFrameworkCore.Metadata.Internal;
using Microsoft.Extensions.Options;
using SharksProMax.Application.Payments.DTOs;
using SharksProMax.Application.Payments.Interfaces;
using SharksProMax.Infrastructure.Payments.Paystack.Models;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace SharksProMax.Infrastructure.Payments.Paystack;

public class PaystackService : IPaystackService
{
    private readonly HttpClient _httpClient;
    private readonly PaystackOptions _options;

    public PaystackService(
        HttpClient httpClient,
        IOptions<PaystackOptions> options)
    {
        _httpClient = httpClient;
        _options = options.Value;
    }

    public async Task<PaystackInitializationResult> InitializeTransactionAsync(
        string email,
        int amount,
        string reference,
        CancellationToken cancellationToken = default)
    {
        var request = new PaystackInitializeRequest
        {
            Email = email,
            Amount = amount.ToString(),
            Currency = "GHS",
            Reference = reference
        };

        using var httpRequest = new HttpRequestMessage(
            HttpMethod.Post,
            "transaction/initialize");

        httpRequest.Headers.Authorization =
            new AuthenticationHeaderValue(
                "Bearer",
                _options.SecretKey);

        httpRequest.Content = JsonContent.Create(request);

        var response = await _httpClient.SendAsync(
            httpRequest,
            cancellationToken);

        response.EnsureSuccessStatusCode();

        var result =
            await response.Content.ReadFromJsonAsync<PaystackInitializeResponse>(
                cancellationToken);

        if (result is null || !result.Status)
        {
            throw new InvalidOperationException(
                result?.Message ?? "Unable to initialize Paystack transaction.");
        }

        return new PaystackInitializationResult
        {
            AuthorizationUrl = result.Data.AuthorizationUrl,
            AccessCode = result.Data.AccessCode,
            Reference = result.Data.Reference
        };
    }


    public async Task<PaystackVerificationResult> VerifyTransactionAsync(
     string reference,
     CancellationToken cancellationToken = default)
    {
        using var httpRequest = new HttpRequestMessage(
            HttpMethod.Get,
            $"transaction/verify/{reference}");

        httpRequest.Headers.Authorization =
            new AuthenticationHeaderValue(
                "Bearer",
                _options.SecretKey);

        var response = await _httpClient.SendAsync(
            httpRequest,
            cancellationToken);

        response.EnsureSuccessStatusCode();

        var result =
            await response.Content.ReadFromJsonAsync<PaystackVerifyResponse>(
                cancellationToken);

        if (result is null || !result.Status)
        {
            throw new InvalidOperationException(
                result?.Message ?? "Unable to verify Paystack transaction.");
        }

        return new PaystackVerificationResult
        {
            PaystackId = result.Data.Id,
            Status = result.Data.Status,
            Amount = result.Data.Amount,
            Currency = result.Data.Currency,
            Channel = result.Data.Channel,
            PaidAt = result.Data.PaidAt,
            Reference = result.Data.Reference
        };
    }
}
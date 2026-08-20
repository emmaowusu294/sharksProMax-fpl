using SharksProMax.Application.Payments.DTOs;

namespace SharksProMax.Application.Payments.Interfaces;

public interface IPaystackService
{
    Task<PaystackInitializationResult> InitializeTransactionAsync(
        string email,
        int amount,
        string reference,
        CancellationToken cancellationToken = default);

    Task<PaystackVerificationResult> VerifyTransactionAsync(
    string reference,
    CancellationToken cancellationToken = default);
}
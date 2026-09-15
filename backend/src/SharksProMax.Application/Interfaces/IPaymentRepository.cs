using SharksProMax.Application.Payments.DTOs;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Application.Payments.Interfaces;

public interface IPaymentRepository
{
    Task AddAsync(
        Payment payment,
        CancellationToken cancellationToken = default);

    Task<Payment?> GetByReferenceAsync(
        string reference,
        CancellationToken cancellationToken = default);

    Task UpdateAsync(
        Payment payment,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Payment>> GetAsync(
        int? gameweek = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Payment>> GetAllAsync(
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PaymentGameweekSummaryDto>>
        GetGameweekPaymentSummariesAsync(
            CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Payment>>
        GetSuccessfulPaymentsAsync(
            CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Payment>>
        GetSuccessfulPaymentsUpToGameweekAsync(
            int gameweekId,
            CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Payment>>
        GetSuccessfulPaymentsByFplEntryIdAsync(
            int fplEntryId,
            CancellationToken cancellationToken = default);

    // The admin overview only needs to know which manager
    // paid for which gameweek. It does not need the complete
    // Payment entity.
    Task<IReadOnlyList<(int FplEntryId, int Gameweek)>>
        GetSuccessfulPaymentGameweeksUpToGameweekAsync(
            int gameweekId,
            CancellationToken cancellationToken = default);
}
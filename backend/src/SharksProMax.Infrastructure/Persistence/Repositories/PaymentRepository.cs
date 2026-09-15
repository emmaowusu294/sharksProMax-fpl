using Microsoft.EntityFrameworkCore;
using SharksProMax.Application.Payments.DTOs;
using SharksProMax.Application.Payments.Interfaces;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Repositories;

public class PaymentRepository : IPaymentRepository
{
    private readonly AppDbContext _dbContext;

    public PaymentRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task AddAsync(
        Payment payment,
        CancellationToken cancellationToken = default)
    {
        await _dbContext.Payments.AddAsync(
            payment,
            cancellationToken);

        await _dbContext.SaveChangesAsync(
            cancellationToken);
    }

    public async Task<Payment?> GetByReferenceAsync(
        string reference,
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.Payments
            .FirstOrDefaultAsync(
                payment => payment.Reference == reference,
                cancellationToken);
    }

    public async Task UpdateAsync(
        Payment payment,
        CancellationToken cancellationToken = default)
    {
        _dbContext.Payments.Update(payment);

        await _dbContext.SaveChangesAsync(
            cancellationToken);
    }

    public async Task<IReadOnlyList<Payment>> GetAsync(
        int? gameweek = null,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Payments
            .AsNoTracking();

        if (gameweek.HasValue)
        {
            query = query.Where(
                payment => payment.Gameweek == gameweek.Value);
        }

        return await query
            .OrderByDescending(
                payment => payment.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Payment>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.Payments
            .AsNoTracking()
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<PaymentGameweekSummaryDto>>
        GetGameweekPaymentSummariesAsync(
            CancellationToken cancellationToken = default)
    {
        return await _dbContext.Payments
            .AsNoTracking()
            .Where(payment => payment.Status == "success")
            .GroupBy(payment => payment.Gameweek)
            .Select(group => new PaymentGameweekSummaryDto
            {
                Gameweek = group.Key,
                EntryCount = group.Count(),
                CollectedMinorUnits = group.Sum(
                    payment => payment.Amount)
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Payment>>
        GetSuccessfulPaymentsAsync(
            CancellationToken cancellationToken = default)
    {
        return await _dbContext.Payments
            .AsNoTracking()
            .Where(payment => payment.Status == "success")
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Payment>>
        GetSuccessfulPaymentsUpToGameweekAsync(
            int gameweekId,
            CancellationToken cancellationToken = default)
    {
        return await _dbContext.Payments
            .AsNoTracking()
            .Where(payment =>
                payment.Status == "success" &&
                payment.Gameweek <= gameweekId)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Payment>>
        GetSuccessfulPaymentsByFplEntryIdAsync(
            int fplEntryId,
            CancellationToken cancellationToken = default)
    {
        return await _dbContext.Payments
            .AsNoTracking()
            .Where(payment =>
                payment.Status == "success" &&
                payment.FplEntryId == fplEntryId)
            .OrderBy(payment => payment.Gameweek)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<(int FplEntryId, int Gameweek)>>
        GetSuccessfulPaymentGameweeksUpToGameweekAsync(
            int gameweekId,
            CancellationToken cancellationToken = default)
    {
        /*
         * The admin overview does not need the complete Payment entity.
         *
         * It only needs:
         * - FplEntryId
         * - Gameweek
         *
         * Projecting only these columns reduces the amount of data
         * PostgreSQL has to return and the amount of data Npgsql has
         * to materialize.
         */
        var payments = await _dbContext.Payments
            .AsNoTracking()
            .Where(payment =>
                payment.Status == "success" &&
                payment.Gameweek <= gameweekId)
            .Select(payment => new
            {
                payment.FplEntryId,
                payment.Gameweek
            })
            .ToListAsync(cancellationToken);

        return payments
            .Select(payment =>
                (payment.FplEntryId, payment.Gameweek))
            .ToList();
    }
}
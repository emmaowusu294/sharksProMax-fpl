using Microsoft.EntityFrameworkCore;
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

        await _dbContext.SaveChangesAsync(cancellationToken);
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

        await _dbContext.SaveChangesAsync(cancellationToken);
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
            .OrderByDescending(payment => payment.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Payment>> GetAllAsync(
    CancellationToken cancellationToken = default)
    {
        return await _dbContext.Payments
            .AsNoTracking()
            .ToListAsync(cancellationToken);
    }
}
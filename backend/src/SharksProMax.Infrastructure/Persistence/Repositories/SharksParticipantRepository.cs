using Microsoft.EntityFrameworkCore;
using SharksProMax.Application.Participants.Interfaces;
using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Persistence.Repositories;

public class SharksParticipantRepository : ISharksParticipantRepository
{
    private readonly AppDbContext _dbContext;

    public SharksParticipantRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<SharksParticipant?> GetByFplEntryIdAsync(
        int fplEntryId,
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.SharksParticipants
            .FirstOrDefaultAsync(
                participant => participant.FplEntryId == fplEntryId,
                cancellationToken);
    }

    public async Task AddAsync(
        SharksParticipant participant,
        CancellationToken cancellationToken = default)
    {
        await _dbContext.SharksParticipants.AddAsync(
            participant,
            cancellationToken);

        await _dbContext.SaveChangesAsync(cancellationToken);
    }
}
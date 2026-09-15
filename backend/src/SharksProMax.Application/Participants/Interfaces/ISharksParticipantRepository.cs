using SharksProMax.Domain.Entities;

namespace SharksProMax.Application.Participants.Interfaces;

public interface ISharksParticipantRepository
{
    Task<SharksParticipant?> GetByFplEntryIdAsync(
        int fplEntryId,
        CancellationToken cancellationToken = default);

    Task AddAsync(
        SharksParticipant participant,
        CancellationToken cancellationToken = default);
}
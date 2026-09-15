using SharksProMax.Application.Admin.DTOs;

namespace SharksProMax.Application.Admin.Interfaces;

public interface IAdminService
{
    Task<AdminPaymentOverviewDto>
    GetParticipantPaymentOverviewAsync(
        int gameweekId,
        CancellationToken cancellationToken = default);

    Task<AdminParticipantDetailsDto>
    GetParticipantDetailsAsync(
        int fplEntryId,
        CancellationToken cancellationToken = default);
}

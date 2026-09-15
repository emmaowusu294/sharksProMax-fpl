namespace SharksProMax.Application.Admin.DTOs;

public class AdminPaymentOverviewDto
{
    public int Gameweek { get; set; }

    public int TotalParticipants { get; set; }

    public int PaidCount { get; set; }

    public int UnpaidCount { get; set; }

    public int NeverPaidCount { get; set; }

    public int WarningCount { get; set; }

    public int SuspensionCandidateCount { get; set; }

    public IReadOnlyList<AdminParticipantPaymentDto> Participants { get; set; }
        = [];
}
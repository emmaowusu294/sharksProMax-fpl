namespace SharksProMax.Application.Admin.DTOs;

public class AdminParticipantDetailsDto
{
    public int FplEntryId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string FplTeamName { get; set; } = string.Empty;

    public IReadOnlyList<AdminParticipantGameweekDto> Gameweeks { get; set; } = [];

    public int ConsecutiveMissedGameweeks { get; set; }

    public bool IsSuspensionCandidate { get; set; }

    public bool NeverPaid { get; set; }
}
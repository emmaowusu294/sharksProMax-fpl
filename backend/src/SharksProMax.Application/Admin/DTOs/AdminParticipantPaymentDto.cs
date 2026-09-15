public class AdminParticipantPaymentDto
{
    public int FplEntryId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string FplTeamName { get; set; } = string.Empty;

    public IReadOnlyList<int> PaidGameweeks { get; set; } = [];

    public IReadOnlyList<int> MissedGameweeks { get; set; } = [];

    public int ConsecutiveMissedGameweeks { get; set; }

    public bool IsSuspensionCandidate { get; set; }

    public bool NeverPaid { get; set; }
}
public class LeaderboardEntryDto
{
    public int EntryId { get; set; }

    public int Rank { get; set; }

    public string ManagerName { get; set; } = string.Empty;

    public string TeamName { get; set; } = string.Empty;

    public int Points { get; set; }

    public string? ChipUsed { get; set; }

    public bool IsPaid { get; set; }

    public bool HasExtraTransfers { get; set; }
}
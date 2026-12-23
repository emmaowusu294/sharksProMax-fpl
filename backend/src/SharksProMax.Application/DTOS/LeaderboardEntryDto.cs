namespace SharksProMax.Application.Fpl.DTOs;

// One row of a gameweek leaderboard.
// A null number means the data is still missing.
public class LeaderboardEntryDto
{
    public int EntryId { get; set; }

    public string ManagerName { get; set; } = string.Empty;

    public string TeamName { get; set; } = string.Empty;

    // The place among all approved members.
    public int? Rank { get; set; }

    // True for someone who was in that week but is no longer a member.
    // They have no Rank and no member page.
    public bool HasLeft { get; set; }

    // True if the admin ticked them for this gameweek.
    public bool IsIn { get; set; }

    // The place among the people who are in. Null if they are not in.
    public int? EntrantRank { get; set; }

    // The chip name from FPL: 3xc, bboost, wildcard or freehit.
    public string? ChipUsed { get; set; }

    // How the score was worked out.
    public int? FplPoints { get; set; }

    public int? TransferCost { get; set; }

    public int? TripleCaptainExtra { get; set; }

    public int? BenchBoostPoints { get; set; }

    public int? SharksPoints { get; set; }

    public bool IsProvisional { get; set; }

    // For example "Joined in gameweek 18".
    public string? Note { get; set; }
}

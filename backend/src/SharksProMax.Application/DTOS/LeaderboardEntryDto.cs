namespace SharksProMax.Application.Fpl.DTOs;

// One row of the leaderboard.
// A null number means the data is still missing.
public class LeaderboardEntryDto
{
    public int EntryId { get; set; }

    public int? Rank { get; set; }

    public string ManagerName { get; set; } = string.Empty;

    public string TeamName { get; set; } = string.Empty;

    // The chip name from FPL: 3xc, bboost, wildcard or freehit.
    public string? ChipUsed { get; set; }

    // How the score was worked out.
    public int? FplPoints { get; set; }

    public int? TransferCost { get; set; }

    public int? TripleCaptainExtra { get; set; }

    public int? BenchBoostPoints { get; set; }

    public int? SharksPoints { get; set; }

    public bool IsProvisional { get; set; }

    // The website from Part A reads "points". Keeping it means the live site
    // still works between the API deploy and the website deploy.
    // It can be removed in Part C.
    public int? Points => SharksPoints;
}

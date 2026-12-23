namespace SharksProMax.Application.Fpl.DTOs;

// Everything on one member's page.
public class MemberDto
{
    public int EntryId { get; set; }

    public string ManagerName { get; set; } = string.Empty;

    public string TeamName { get; set; } = string.Empty;

    public string Season { get; set; } = string.Empty;

    public int? SeasonPoints { get; set; }

    public int? SeasonRank { get; set; }

    public int MemberCount { get; set; }

    public DateTimeOffset? LastUpdated { get; set; }

    public bool IsSavedCopy { get; set; }

    // Oldest gameweek first.
    public IReadOnlyList<MemberWeekDto> Weeks { get; set; } = [];
}

public class MemberWeekDto
{
    public int GameweekId { get; set; }

    public int? FplPoints { get; set; }

    public int? TransferCost { get; set; }

    public int? TripleCaptainExtra { get; set; }

    public int? BenchBoostPoints { get; set; }

    public int? SharksPoints { get; set; }

    public string? ChipUsed { get; set; }

    public string? CaptainName { get; set; }

    public bool IsProvisional { get; set; }

    public string? Note { get; set; }

    // The season rank after this gameweek.
    public int? SeasonRank { get; set; }

    // Places gained since the gameweek before. Negative means they dropped.
    public int? RankChange { get; set; }
}

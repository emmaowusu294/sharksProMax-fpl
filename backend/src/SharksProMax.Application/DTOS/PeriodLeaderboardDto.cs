namespace SharksProMax.Application.Fpl.DTOs;

// The leaderboard for a month or a whole season.
public class PeriodLeaderboardDto
{
    // For example "December" or "2026/27".
    public string Title { get; set; } = string.Empty;

    public int FirstGameweek { get; set; }

    public int LastGameweek { get; set; }

    public DateTimeOffset? LastUpdated { get; set; }

    public bool IsProvisional { get; set; }

    public bool IsSavedCopy { get; set; }

    // true when the last gameweek of this month is final, so its winner can no
    // longer change. Always false for a season, and while FPL is down, because
    // then we cannot be sure that we saved the whole month.
    public bool IsMonthFinal { get; set; }

    // The months that have started, so the website can show buttons for them.
    public IReadOnlyList<string> Months { get; set; } = [];

    public IReadOnlyList<PeriodEntryDto> Entries { get; set; } = [];
}

public class PeriodEntryDto
{
    public int EntryId { get; set; }

    public string ManagerName { get; set; } = string.Empty;

    public string TeamName { get; set; } = string.Empty;

    public int? Rank { get; set; }

    public int? SharksPoints { get; set; }

    // For example "Gameweek 1 counts as 0 (not in yet)".
    public string? Note { get; set; }
}

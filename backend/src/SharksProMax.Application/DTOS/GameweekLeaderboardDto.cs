namespace SharksProMax.Application.Fpl.DTOs;

public class GameweekLeaderboardDto
{
    public int GameweekId { get; set; }

    // How old the scores are.
    public DateTimeOffset? LastUpdated { get; set; }

    // True until FPL marks the gameweek final and no score is missing.
    public bool IsProvisional { get; set; }

    // True when FPL is down and we are showing what we saved before.
    public bool IsSavedCopy { get; set; }

    // False means the admin has not ticked anyone yet.
    public bool HasEntries { get; set; }

    // The FPL entry IDs of the best entrants. More than one means a tie.
    // Until WinnerIsFinal is true, they are only leading.
    public IReadOnlyList<int> Winners { get; set; } = [];

    public bool WinnerIsFinal { get; set; }

    // Approved members, plus anyone who was in for this gameweek.
    public IReadOnlyList<LeaderboardEntryDto> Entries { get; set; } = [];
}

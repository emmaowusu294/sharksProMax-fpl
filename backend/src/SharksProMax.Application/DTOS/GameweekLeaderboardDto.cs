namespace SharksProMax.Application.Fpl.DTOs;

public class GameweekLeaderboardDto
{
    public int GameweekId { get; set; }

    // When we last read the scores from FPL.
    public DateTimeOffset LastUpdated { get; set; }

    // True until FPL marks the gameweek final and no score is missing.
    public bool IsProvisional { get; set; }

    public IReadOnlyList<LeaderboardEntryDto> Entries { get; set; } = [];
}

namespace SharksProMax.Application.Fpl.DTOs;

public class GameweekLeaderboardDto
{
    public int GameweekId { get; set; }

    public DateTimeOffset LastUpdated { get; set; }

    public IReadOnlyList<LeaderboardEntryDto> Entries { get; set; } = [];
}
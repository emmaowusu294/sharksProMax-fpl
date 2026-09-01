namespace SharksProMax.Application.Fpl.DTOs;

public class LeaderboardEntryDto
{
    public int Rank { get; set; }

    public string ManagerName { get; set; } = string.Empty;

    public string TeamName { get; set; } = string.Empty;

    public int Points { get; set; }

    public string? ChipUsed { get; set; }
}
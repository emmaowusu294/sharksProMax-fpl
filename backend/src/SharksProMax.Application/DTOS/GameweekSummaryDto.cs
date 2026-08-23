namespace SharksProMax.Application.Fpl.DTOs;

public class GameweekSummaryDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public int EntryCount { get; set; }

    public int CollectedMinorUnits { get; set; }

    public bool IsCurrent { get; set; }
}
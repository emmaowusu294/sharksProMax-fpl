namespace SharksProMax.Application.Fpl.DTOs;

public class GameweekStatusDto
{
    public int Id { get; set; }

    public string Name => $"Gameweek {Id}";

    public DateTimeOffset DeadlineTime { get; set; }

    public bool IsCurrent { get; set; }

    public bool IsNext { get; set; }

    public bool Finished { get; set; }

    public bool DataChecked { get; set; }

    public bool IsEntryOpen =>
        DateTimeOffset.UtcNow < DeadlineTime.AddHours(-3);
}
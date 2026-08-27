namespace SharksProMax.Application.Fpl.DTOs;

public class EntryStatusDto
{
    public bool IsOpen { get; set; }

    public int? GameweekId { get; set; }

    public DateTimeOffset? DeadlineTime { get; set; }

    public string Message { get; set; } = string.Empty;
}
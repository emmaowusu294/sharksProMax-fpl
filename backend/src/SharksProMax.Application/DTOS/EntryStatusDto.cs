namespace SharksProMax.Application.Fpl.DTOs;

public class EntryStatusDto
{
    public bool IsOpen { get; set; }

    public string Status { get; set; } = string.Empty;

    public int? GameweekId { get; set; }

    public DateTimeOffset? DeadlineTime { get; set; }

    public string Message { get; set; } = string.Empty;
}
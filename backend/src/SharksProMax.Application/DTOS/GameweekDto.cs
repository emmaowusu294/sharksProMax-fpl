namespace SharksProMax.Application.Fpl.DTOs;

//gameweek dto
public class GameweekDto
{
    public int Id { get; set; }
    public string Name { get; set; } = null!;

    // The website counts down to the first one that has not passed.
    public DateTimeOffset DeadlineTime { get; set; }
}
namespace SharksProMax.Application.Fpl.DTOs;

public class FixtureEventDto
{
    public string Type { get; set; } = string.Empty;

    public int PlayerId { get; set; }

    public string PlayerName { get; set; } = string.Empty;

    public string PlayerImageUrl { get; set; } = string.Empty;

    public int TeamId { get; set; }

    public int Minute { get; set; }
}
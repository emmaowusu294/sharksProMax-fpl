using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

// The 15 players a manager had in one gameweek.
public class FplPicksResponse
{
    [JsonPropertyName("picks")]
    public List<FplPick> Picks { get; set; } = [];
}

public class FplPick
{
    [JsonPropertyName("element")]
    public int PlayerId { get; set; }

    [JsonPropertyName("position")]
    public int Position { get; set; }

    [JsonPropertyName("multiplier")]
    public int Multiplier { get; set; }

    [JsonPropertyName("is_captain")]
    public bool IsCaptain { get; set; }
}

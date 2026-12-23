using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

// The points of every player in one gameweek.
public class FplLiveResponse
{
    [JsonPropertyName("elements")]
    public List<FplLivePlayer> Players { get; set; } = [];
}

public class FplLivePlayer
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("stats")]
    public FplLiveStats Stats { get; set; } = new();
}

public class FplLiveStats
{
    [JsonPropertyName("total_points")]
    public int TotalPoints { get; set; }
}

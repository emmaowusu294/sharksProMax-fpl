using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

// The points of every player in one gameweek.
public class FplLiveResponse
{
    // Not from FPL. We write down when we got this answer.
    [JsonIgnore]
    public DateTimeOffset FetchedAt { get; set; }

    [JsonPropertyName("elements")]
    public List<FplLivePlayer> Players { get; set; } = [];
}

public class FplLivePlayer
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("stats")]
    public FplLiveStats Stats { get; set; } = new();

    // The same points again, split by match.
    [JsonPropertyName("explain")]
    public List<FplPlayerMatch> Matches { get; set; } = [];
}

public class FplPlayerMatch
{
    [JsonPropertyName("fixture")]
    public int FixtureId { get; set; }

    [JsonPropertyName("stats")]
    public List<FplPointReason> Reasons { get; set; } = [];
}

// For example: goals_scored, 2 goals, 10 points.
public class FplPointReason
{
    [JsonPropertyName("identifier")]
    public string Identifier { get; set; } = string.Empty;

    [JsonPropertyName("value")]
    public int Value { get; set; }

    [JsonPropertyName("points")]
    public int Points { get; set; }
}

public class FplLiveStats
{
    [JsonPropertyName("total_points")]
    public int TotalPoints { get; set; }
}

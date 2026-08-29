using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplLeagueStandingsResponse
{
    [JsonPropertyName("standings")]
    public FplLeagueStandings Standings { get; set; } = null!;
}

public class FplLeagueStandings
{
    [JsonPropertyName("results")]
    public List<FplLeagueStanding> Results { get; set; } = [];

    [JsonPropertyName("has_next")]
    public bool HasNext { get; set; }

    [JsonPropertyName("page")]
    public int Page { get; set; }
}

public class FplLeagueStanding
{
    [JsonPropertyName("player_name")]
    public string PlayerName { get; set; } = string.Empty;

    [JsonPropertyName("entry_name")]
    public string EntryName { get; set; } = string.Empty;

    [JsonPropertyName("event_total")]
    public int EventTotal { get; set; }
}
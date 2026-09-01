using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplLeagueStandingsResponse
{
    [JsonPropertyName("standings")]
    public FplLeagueStandings Standings { get; set; } = null!;

    [JsonPropertyName("last_updated_data")]
    public DateTimeOffset LastUpdatedData { get; set; }
}

public class FplLeagueStandings
{
    [JsonPropertyName("results")]
    public List<FplLeagueStanding> Results { get; set; } = [];

    [JsonPropertyName("has_next")]
    public bool HasNext { get; set; }
}

public class FplLeagueStanding
{
    [JsonPropertyName("entry")]
    public int EntryId { get; set; }

    [JsonPropertyName("player_name")]
    public string PlayerName { get; set; } = string.Empty;

    [JsonPropertyName("entry_name")]
    public string EntryName { get; set; } = string.Empty;

    [JsonPropertyName("event_total")]
    public int EventTotal { get; set; }
}
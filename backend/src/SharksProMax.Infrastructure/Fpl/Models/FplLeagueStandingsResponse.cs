using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplLeagueStandingsResponse
{
    [JsonPropertyName("standings")]
    public FplLeagueStandings Standings { get; set; } = null!;

    // People who joined the league since the last gameweek.
    // FPL keeps them out of the standings until the next one ends.
    [JsonPropertyName("new_entries")]
    public FplNewEntries NewEntries { get; set; } = new();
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
}

public class FplNewEntries
{
    [JsonPropertyName("results")]
    public List<FplNewEntry> Results { get; set; } = [];

    [JsonPropertyName("has_next")]
    public bool HasNext { get; set; }
}

public class FplNewEntry
{
    [JsonPropertyName("entry")]
    public int EntryId { get; set; }

    [JsonPropertyName("entry_name")]
    public string EntryName { get; set; } = string.Empty;

    [JsonPropertyName("player_first_name")]
    public string FirstName { get; set; } = string.Empty;

    [JsonPropertyName("player_last_name")]
    public string LastName { get; set; } = string.Empty;
}

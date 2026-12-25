using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplBootstrapResponse
{
    [JsonPropertyName("events")]
    public List<FplEvent> Events { get; set; } = [];

    // The months. FPL decides which gameweeks belong to each one.
    [JsonPropertyName("phases")]
    public List<FplPhase> Phases { get; set; } = [];

    // When each chip can be used.
    [JsonPropertyName("chips")]
    public List<FplChipWindow> Chips { get; set; } = [];

    [JsonPropertyName("teams")]
    public List<FplTeam> Teams { get; set; } = [];

    [JsonPropertyName("elements")]
    public List<FplPlayer> Elements { get; set; } = [];
}

public class FplChipWindow
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("start_event")]
    public int FirstGameweek { get; set; }

    [JsonPropertyName("stop_event")]
    public int LastGameweek { get; set; }
}

public class FplPhase
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("start_event")]
    public int FirstGameweek { get; set; }

    [JsonPropertyName("stop_event")]
    public int LastGameweek { get; set; }
}

using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

// One FPL team, with the leagues it is in. We only read the leagues.
public class FplEntryResponse
{
    [JsonPropertyName("leagues")]
    public FplEntryLeagues? Leagues { get; set; }
}

public class FplEntryLeagues
{
    [JsonPropertyName("classic")]
    public List<FplEntryLeague>? Classic { get; set; }
}

public class FplEntryLeague
{
    [JsonPropertyName("id")]
    public int Id { get; set; }
}

using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplFixtureStat
{
    [JsonPropertyName("identifier")]
    public string Identifier { get; set; } = string.Empty;

    [JsonPropertyName("h")]
    public List<FplFixtureStatValue> Home { get; set; } = [];

    [JsonPropertyName("a")]
    public List<FplFixtureStatValue> Away { get; set; } = [];
}
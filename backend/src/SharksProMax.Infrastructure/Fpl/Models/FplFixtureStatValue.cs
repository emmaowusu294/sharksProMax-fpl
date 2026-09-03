using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplFixtureStatValue
{
    [JsonPropertyName("element")]
    public int Element { get; set; }

    [JsonPropertyName("value")]
    public int Value { get; set; }
}
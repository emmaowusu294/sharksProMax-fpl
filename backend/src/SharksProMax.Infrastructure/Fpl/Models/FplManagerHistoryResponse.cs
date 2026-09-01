using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplManagerHistoryResponse
{
    [JsonPropertyName("chips")]
    public List<FplChip> Chips { get; set; } = [];
}

public class FplChip
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("event")]
    public int Event { get; set; }

    [JsonPropertyName("time")]
    public DateTimeOffset Time { get; set; }
}
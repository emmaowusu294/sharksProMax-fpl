using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplManagerHistoryResponse
{
    [JsonPropertyName("current")]
    public List<FplManagerGameweekHistory> Current { get; set; } = [];

    [JsonPropertyName("chips")]
    public List<FplChip> Chips { get; set; } = [];
}

public class FplManagerGameweekHistory
{
    [JsonPropertyName("event")]
    public int Event { get; set; }

    [JsonPropertyName("points")]
    public int Points { get; set; }

    [JsonPropertyName("event_transfers")]
    public int EventTransfers { get; set; }

    [JsonPropertyName("event_transfers_cost")]
    public int EventTransfersCost { get; set; }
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
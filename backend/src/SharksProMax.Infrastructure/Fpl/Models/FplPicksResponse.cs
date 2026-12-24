using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

// The 15 players a manager had in one gameweek.
public class FplPicksResponse
{
    [JsonPropertyName("picks")]
    public List<FplPick> Picks { get; set; } = [];

    [JsonPropertyName("active_chip")]
    public string? ActiveChip { get; set; }

    [JsonPropertyName("entry_history")]
    public FplPicksHistory? History { get; set; }

    // Filled after the last match, when FPL swaps players who did not play.
    [JsonPropertyName("automatic_subs")]
    public List<FplAutomaticSub> AutomaticSubs { get; set; } = [];
}

public class FplAutomaticSub
{
    [JsonPropertyName("element_in")]
    public int InId { get; set; }

    [JsonPropertyName("element_out")]
    public int OutId { get; set; }
}

public class FplPicksHistory
{
    [JsonPropertyName("event_transfers_cost")]
    public int EventTransfersCost { get; set; }
}

public class FplPick
{
    [JsonPropertyName("element")]
    public int PlayerId { get; set; }

    [JsonPropertyName("position")]
    public int Position { get; set; }

    [JsonPropertyName("multiplier")]
    public int Multiplier { get; set; }

    [JsonPropertyName("is_captain")]
    public bool IsCaptain { get; set; }

    [JsonPropertyName("is_vice_captain")]
    public bool IsViceCaptain { get; set; }
}

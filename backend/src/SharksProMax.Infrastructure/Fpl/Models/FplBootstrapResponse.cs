using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplBootstrapResponse
{
    [JsonPropertyName("events")]
    public List<FplEvent> Events { get; set; } = [];

    [JsonPropertyName("teams")]
    public List<FplTeam> Teams { get; set; } = [];

    [JsonPropertyName("elements")]
    public List<FplPlayer> Elements { get; set; } = [];
}
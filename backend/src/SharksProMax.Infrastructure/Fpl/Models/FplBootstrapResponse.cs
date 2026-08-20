using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplBootstrapResponse
{
    [JsonPropertyName("events")]
    public List<FplEvent> Events { get; set; } = [];
}
using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplEvent
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("is_next")]
    public bool IsNext { get; set; }
}
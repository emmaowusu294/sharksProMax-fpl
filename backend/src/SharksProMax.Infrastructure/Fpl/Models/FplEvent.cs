using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplEvent
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("is_current")]
    public bool IsCurrent { get; set; }

    [JsonPropertyName("is_next")]
    public bool IsNext { get; set; }

    [JsonPropertyName("deadline_time")]
    public DateTimeOffset DeadlineTime { get; set; }

    [JsonPropertyName("finished")]
    public bool Finished { get; set; }

    [JsonPropertyName("data_checked")]
    public bool DataChecked { get; set; }
}
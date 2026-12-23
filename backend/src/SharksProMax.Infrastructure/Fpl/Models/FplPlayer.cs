using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplPlayer
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("first_name")]
    public string FirstName { get; set; } = string.Empty;

    [JsonPropertyName("second_name")]
    public string SecondName { get; set; } = string.Empty;

    [JsonPropertyName("web_name")]
    public string WebName { get; set; } = string.Empty;

    [JsonPropertyName("photo")]
    public string Photo { get; set; } = string.Empty;

    [JsonPropertyName("opta_code")]
    public string OptaCode { get; set; } = string.Empty;

    [JsonPropertyName("team")]
    public int Team { get; set; }

    [JsonPropertyName("element_type")]
    public int Role { get; set; }

    [JsonPropertyName("status")]
    public string Status { get; set; } = "a";

    [JsonPropertyName("chance_of_playing_next_round")]
    public int? ChanceNextGameweek { get; set; }
}
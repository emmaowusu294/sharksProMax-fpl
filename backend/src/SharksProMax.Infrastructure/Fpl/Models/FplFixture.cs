using System.Text.Json.Serialization;

namespace SharksProMax.Infrastructure.Fpl.Models;

public class FplFixture
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("event")]
    public int? Event { get; set; }

    [JsonPropertyName("team_h")]
    public int TeamHome { get; set; }

    [JsonPropertyName("team_a")]
    public int TeamAway { get; set; }

    [JsonPropertyName("team_h_score")]
    public int? TeamHomeScore { get; set; }

    [JsonPropertyName("team_a_score")]
    public int? TeamAwayScore { get; set; }

    [JsonPropertyName("kickoff_time")]
    public DateTimeOffset? KickoffTime { get; set; }

    [JsonPropertyName("started")]
    public bool Started { get; set; }

    [JsonPropertyName("finished")]
    public bool Finished { get; set; }

    [JsonPropertyName("finished_provisional")]
    public bool FinishedProvisional { get; set; }

    [JsonPropertyName("minutes")]
    public int Minutes { get; set; }

    [JsonPropertyName("stats")]
    public List<FplFixtureStat> Stats { get; set; } = [];

    // Not from FPL. "waiting", "playing" or "over", in one word.
    [JsonIgnore]
    public string State =>
        Finished || FinishedProvisional ? "over"
            : Started ? "playing"
            : "waiting";
}
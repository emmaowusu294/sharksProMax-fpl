using Microsoft.Extensions.Configuration;

namespace SharksProMax.Infrastructure.Fpl;

// FPL gives our league a new ID every season. On Azure the setting is called
// Fpl__LeagueId, so a new season needs no code change.
public class FplSettings
{
    // Season 2026/27. Used when there is no setting.
    public const int DefaultLeagueId = 1289160;

    public int LeagueId { get; }

    public FplSettings(IConfiguration configuration)
    {
        var setting = configuration["Fpl:LeagueId"]?.Trim();

        // A typing mistake must not quietly show another league.
        LeagueId = string.IsNullOrEmpty(setting) ? DefaultLeagueId
            : int.TryParse(setting, out var id) && id > 0 ? id
            : throw new InvalidOperationException(
                "The setting Fpl__LeagueId must be a number, such as 1289160.");
    }
}

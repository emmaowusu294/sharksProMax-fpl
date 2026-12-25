using Microsoft.Extensions.Configuration;

namespace SharksProMax.Infrastructure.Stories;

// The switch for the season stories. On Azure the setting is called
// SeasonStories__Enabled. Set it to false and the website shows only the
// stories it had before, without any code change.
public class SeasonStorySettings
{
    public bool IsOn { get; }

    public SeasonStorySettings(IConfiguration configuration)
    {
        // No setting means on. Only a clear "false" switches it off.
        IsOn = !string.Equals(
            configuration["SeasonStories:Enabled"]?.Trim(), "false", StringComparison.OrdinalIgnoreCase);
    }
}

using Microsoft.Extensions.Configuration;

namespace SharksProMax.Infrastructure.Live;

// The one switch for everything live. On Azure the setting is called
// Live__Enabled. Set it to false and the API and the website go back to how
// they worked before live stories, without any code change.
public class LiveSettings
{
    public bool IsOn { get; }

    public LiveSettings(IConfiguration configuration)
    {
        // No setting means on. Only a clear "false" switches it off.
        IsOn = !string.Equals(
            configuration["Live:Enabled"]?.Trim(), "false", StringComparison.OrdinalIgnoreCase);
    }
}

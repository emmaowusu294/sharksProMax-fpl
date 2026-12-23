using Npgsql;

namespace SharksProMax.API.Setup;

// Picks the right database address, and makes sure a laptop
// can never use the live database by accident.
public static class DatabaseSettings
{
    public static string? GetConnectionString(
        IConfiguration configuration,
        bool isDevelopment)
    {
        var live = configuration.GetConnectionString("DefaultConnection");

        // On Azure we use the live database.
        if (!isDevelopment)
        {
            return live;
        }

        // On a laptop we use a different setting.
        var development =
            configuration.GetConnectionString("DevelopmentConnection");

        if (string.IsNullOrWhiteSpace(development))
        {
            throw new InvalidOperationException(
                "Set ConnectionStrings:DevelopmentConnection first. " +
                "The README explains how.");
        }

        var developmentHost = GetHost(development);

        // A database on this computer is always safe.
        if (developmentHost is "localhost" or "127.0.0.1" or "::1")
        {
            return development;
        }

        // For any other host we must know the live host, so we can compare.
        // It can come from its own setting, or from DefaultConnection.
        var liveHost =
            NormalizeHost(configuration["Database:ProductionHost"])
            ?? (string.IsNullOrWhiteSpace(live) ? null : GetHost(live));

        if (liveHost is null)
        {
            throw new InvalidOperationException(
                "The development database is not on this computer, so set " +
                "Database:ProductionHost too. That lets us check they differ.");
        }

        if (developmentHost == liveHost)
        {
            throw new InvalidOperationException(
                "STOPPED: DevelopmentConnection points at the LIVE database. " +
                "Use a local database or a separate Neon branch.");
        }

        return development;
    }

    private static string? GetHost(string connectionString)
    {
        try
        {
            return NormalizeHost(
                new NpgsqlConnectionStringBuilder(connectionString).Host);
        }
        catch (ArgumentException)
        {
            // Do not include the original error. It can contain the password,
            // which is how the old one leaked into the Azure logs.
            throw new InvalidOperationException(
                "A database connection string is not valid. Use the form " +
                "Host=...;Database=...;Username=...;Password=...");
        }
    }

    // Neon has two names for the same database: one with "-pooler" and one
    // without. Remove it so both count as the same host.
    private static string? NormalizeHost(string? host) =>
        string.IsNullOrWhiteSpace(host)
            ? null
            : host.Trim().TrimEnd('.').ToLowerInvariant().Replace("-pooler", "");
}

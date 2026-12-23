using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Integration.Tests;

// A private corner (a "schema") in your local sharks_dev database.
// Each test makes its own and deletes it afterwards, so tests never touch
// the tables you use yourself.
public sealed class TestDatabase : IAsyncDisposable
{
    private readonly string _schema = $"test_{Guid.NewGuid():N}";

    public string ConnectionString { get; }

    private TestDatabase()
    {
        var saved = new ConfigurationBuilder()
            .AddUserSecrets<Program>()
            .AddEnvironmentVariables()
            .Build()
            .GetConnectionString("DevelopmentConnection");

        var settings = new NpgsqlConnectionStringBuilder(saved);

        // The most important check here: never touch any other database.
        if (settings.Host != "localhost" || settings.Database != "sharks_dev")
        {
            throw new InvalidOperationException(
                "Tests only run on localhost, database sharks_dev. " +
                "Set ConnectionStrings:DevelopmentConnection. The README explains how.");
        }

        settings.SearchPath = _schema;
        settings.MaxPoolSize = 10;
        ConnectionString = settings.ConnectionString;
    }

    // An empty corner with no tables.
    public static async Task<TestDatabase> CreateEmptyAsync()
    {
        var database = new TestDatabase();
        await database.RunAsync($"CREATE SCHEMA {database._schema}");

        return database;
    }

    // A corner with all our tables.
    public static async Task<TestDatabase> CreateAsync()
    {
        var database = await CreateEmptyAsync();

        await using var context = database.Open();
        await database.RunAsync(context.Database.GenerateCreateScript());

        return database;
    }

    public AppDbContext Open() => new(
        new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(ConnectionString).Options);

    public async Task RunAsync(string sql)
    {
        await using var connection = new NpgsqlConnection(ConnectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }

    public async Task<T> ReadAsync<T>(string sql)
    {
        await using var connection = new NpgsqlConnection(ConnectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);

        return (T)(await command.ExecuteScalarAsync())!;
    }

    public async ValueTask DisposeAsync()
    {
        await RunAsync($"DROP SCHEMA {_schema} CASCADE");

        await using var connection = new NpgsqlConnection(ConnectionString);
        NpgsqlConnection.ClearPool(connection);
    }
}

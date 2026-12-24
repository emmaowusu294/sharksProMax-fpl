using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Integration.Tests;

// The live database is made by our scripts, not by Entity Framework. So here
// the tables come from the same scripts, with the 31 members of the league.
public class SaveOnScriptTablesTests : IAsyncLifetime
{
    private const int Newest = 16;

    private TestDatabase _database = null!;
    private TestApi _api = null!;
    private HttpClient _admin = null!;

    public async Task InitializeAsync()
    {
        _database = await TestDatabase.CreateEmptyAsync();

        await using (var context = _database.Open())
        {
            await _database.RunAsync(context.GetService<IMigrator>()
                .GenerateScript(toMigration: "AddSharksParticipant"));
        }

        await _database.RunAsync(DatabaseScriptTests.ReadScript("part-c.sql"));
        await _database.RunAsync(DatabaseScriptTests.ReadScript("part-d.sql"));

        _api = new TestApi(_database);
        _api.Fpl.HasLiveTeams = true;
        _api.Fpl.AddsUp = true;
        _api.Fpl.Current = Newest;
        _api.Fpl.PlayerWithoutClub = 14;
        _api.Clock.Now = new DateTimeOffset(2026, 12, 24, 12, 0, 0, TimeSpan.Zero);
        _admin = await _api.CreateAdminClientAsync();
    }

    public async Task DisposeAsync()
    {
        await _api.DisposeAsync();
        await _database.DisposeAsync();
    }

    private Task<HttpResponseMessage> SaveAsync(int gameweek) =>
        _admin.PostAsync($"/api/admin/results/{gameweek}", null);

    private async Task<int[]> GetUnsavedAsync() =>
        (await _admin.GetFromJsonAsync<List<SavedGameweek>>("/api/admin/results"))!
            .Where(row => row.PitchesMissing > 0)
            .Select(row => row.GameweekId)
            .ToArray();

    [Fact]
    public async Task All_16_gameweeks_can_be_saved()
    {
        for (var gameweek = 1; gameweek <= Newest; gameweek++)
        {
            (await SaveAsync(gameweek)).EnsureSuccessStatusCode();
        }

        Assert.Empty(await GetUnsavedAsync());

        await using var context = _database.Open();
        Assert.Equal(Newest * 31, await context.SavedTeams.CountAsync());
        Assert.Equal(Newest * 31 * 15, await context.SavedTeams.SelectMany(team => team.Picks).CountAsync());

        // Someone without a club is saved with an empty club.
        Assert.Equal(Newest, await context.SavedPlayers.CountAsync(player => player.PlayerId == 14 && player.Club == ""));
    }

    // This happened on the live site: Azure stopped the API in the middle of
    // saving gameweek 2, and its unfinished work kept the rows locked.
    [Fact]
    public async Task One_stuck_gameweek_does_not_stop_the_others_and_says_why()
    {
        await using var stopped = new NpgsqlConnection(_database.ConnectionString);
        await stopped.OpenAsync();
        await using var unfinished = await stopped.BeginTransactionAsync();
        await using (var insert = new NpgsqlCommand("""
            INSERT INTO "SavedTeams" ("Id","Season","Gameweek","ParticipantId","TransferCost","SavedAt")
            SELECT gen_random_uuid(), '2026/27', 2, "Id", 0, now() FROM "SharksParticipants"
            """, stopped, unfinished))
        {
            await insert.ExecuteNonQueryAsync();
        }

        (await SaveAsync(1)).EnsureSuccessStatusCode();
        var stuck = await SaveAsync(2);
        (await SaveAsync(3)).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.ServiceUnavailable, stuck.StatusCode);
        Assert.Contains("Another save of this gameweek is not finished yet",
            (await stuck.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("message").GetString());

        await unfinished.RollbackAsync();
        (await SaveAsync(2)).EnsureSuccessStatusCode();
        Assert.Equal(Enumerable.Range(4, Newest - 3), await GetUnsavedAsync());
    }

    [Fact]
    public async Task Only_one_copy_of_the_api_can_save_a_gameweek_and_stuck_work_ends()
    {
        await using var first = _database.Open();
        await using var second = _database.Open();
        await using var transaction = await SaveLock.BeginAsync(first, 2, default);

        await Assert.ThrowsAsync<SaveBusyException>(() => SaveLock.BeginAsync(second, 2, default));

        // Another gameweek is free.
        await using (await SaveLock.BeginAsync(second, 3, default))
        {
        }

        // The database ends it by itself when the API is gone.
        var limit = await first.Database
            .SqlQueryRaw<string>("SELECT current_setting('idle_in_transaction_session_timeout') AS \"Value\"")
            .SingleAsync();
        Assert.Equal("20s", limit);
    }
}

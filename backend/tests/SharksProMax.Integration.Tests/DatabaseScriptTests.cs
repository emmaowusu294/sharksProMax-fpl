using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace SharksProMax.Integration.Tests;

// Runs the real scripts for the live database, on the local one.
public class DatabaseScriptTests
{
    private static string ReadScript(string name)
    {
        // Walk up from the test's folder until we find backend/database.
        var folder = new DirectoryInfo(AppContext.BaseDirectory);

        while (!Directory.Exists(Path.Combine(folder!.FullName, "database")))
        {
            folder = folder.Parent;
        }

        return File.ReadAllText(Path.Combine(folder.FullName, "database", name));
    }

    [Fact]
    public async Task Script_is_safe_to_run_twice_and_can_be_undone()
    {
        await using var database = await TestDatabase.CreateEmptyAsync();
        var script = ReadScript("part-c.sql");
        var undo = ReadScript("part-c-undo.sql");

        // It must stop if this is not the Sharks database.
        await Assert.ThrowsAnyAsync<Exception>(() => database.RunAsync(script));

        // Build the database as it was before Part C, with an old payment
        // and one league manager that was already saved.
        await using (var context = database.Open())
        {
            var migrator = context.GetService<IMigrator>();
            await database.RunAsync(migrator.GenerateScript(toMigration: "AddSharksParticipant"));
        }

        await database.RunAsync("""
            INSERT INTO "Payments" ("Id","Gameweek","FplEntryId","Name","FplTeamName","Email","CustomerPhone","Amount","Currency","Status","Reference","CreatedAt")
            VALUES (gen_random_uuid(), 1, 1, 'a', 'b', 'c', 'd', 1, 'GHS', 'x', 'y', now());
            """);

        var firstEntryId = int.Parse(System.Text.RegularExpressions.Regex
            .Match(script, @"^    \((\d+), ", System.Text.RegularExpressions.RegexOptions.Multiline).Groups[1].Value);
        await database.RunAsync($"""
            INSERT INTO "SharksParticipants" ("Id","FplEntryId","CreatedAt")
            VALUES (gen_random_uuid(), {firstEntryId}, '2026-01-01');
            """);

        // First run.
        await database.RunAsync(script);
        Assert.Equal(31L, await CountAsync("approved"));

        // An admin removes someone, and a new person asks to join.
        await database.RunAsync($"""
            UPDATE "SharksParticipants" SET "Status" = 'removed' WHERE "FplEntryId" = {firstEntryId};
            INSERT INTO "SharksParticipants" ("Id","FplEntryId","Name","CreatedAt") VALUES (gen_random_uuid(), 1, 'New', now());
            """);

        // Second run changes nothing.
        await database.RunAsync(script);
        Assert.Equal(30L, await CountAsync("approved"));
        Assert.Equal(1L, await CountAsync("removed"));
        Assert.Equal(1L, await CountAsync("pending"));

        // The result matches what the C# code expects.
        await using (var context = database.Open())
        {
            Assert.Empty(context.GameweekResults);
            Assert.Empty(context.GameweekEntries);
            Assert.Equal(32, context.SharksParticipants.Count());
        }

        // Undo, twice.
        await database.RunAsync(undo);
        await database.RunAsync(undo);
        Assert.Equal(3L, await database.ReadAsync<long>("""
            SELECT count(*) FROM information_schema.columns
            WHERE table_schema = current_schema() AND table_name = 'SharksParticipants'
            """));

        // After an undo we can run it again.
        await database.RunAsync(script);

        // The old payment is still there after all of this.
        Assert.Equal(1L, await database.ReadAsync<long>("SELECT count(*) FROM \"Payments\""));

        Task<long> CountAsync(string status) => database.ReadAsync<long>(
            $"SELECT count(*) FROM \"SharksParticipants\" WHERE \"Status\" = '{status}'");
    }
}

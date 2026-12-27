using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace SharksProMax.Integration.Tests;

// Runs the real scripts for the live database, on the local one.
public class DatabaseScriptTests
{
    internal static string ReadScript(string name)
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
    public async Task Part_d_only_adds_tables_and_can_be_undone()
    {
        await using var database = await TestDatabase.CreateEmptyAsync();
        var script = ReadScript("part-d.sql");
        var undo = ReadScript("part-d-undo.sql");

        // It must stop when Part C is missing.
        await Assert.ThrowsAnyAsync<Exception>(() => database.RunAsync(script));

        // The database as it is before Part D, with old data in every table.
        await using (var context = database.Open())
        {
            await database.RunAsync(context.GetService<IMigrator>()
                .GenerateScript(toMigration: "AddMembersResultsAndEntries"));
        }

        await database.RunAsync("""
            INSERT INTO "Payments" ("Id","Gameweek","FplEntryId","Name","FplTeamName","Email","CustomerPhone","Amount","Currency","Status","Reference","CreatedAt")
            VALUES (gen_random_uuid(), 1, 1, 'a', 'b', 'c', 'd', 1, 'GHS', 'x', 'y', now());
            INSERT INTO "SharksParticipants" ("Id","FplEntryId","Name","TeamName","Status","CreatedAt")
            VALUES ('00000000-0000-0000-0000-000000000001', 1, 'Old', 'Old FC', 'approved', now());
            INSERT INTO "GameweekEntries" ("Id","Season","Gameweek","ParticipantId","MarkedAt")
            VALUES (gen_random_uuid(), '2026/27', 1, '00000000-0000-0000-0000-000000000001', now());
            INSERT INTO "GameweekResults" ("Id","Season","Gameweek","Month","ParticipantId","Played","FplPoints","TransferCost","TripleCaptainExtra","BenchBoostPoints","SharksPoints","SavedAt")
            VALUES (gen_random_uuid(), '2026/27', 1, 'August', '00000000-0000-0000-0000-000000000001', true, 50, 0, 0, 0, 50, now());
            """);

        var before = await ReadOldDataAsync();

        // Twice, with something saved in between.
        await database.RunAsync(script);
        await database.RunAsync("""
            INSERT INTO "SavedTeams" ("Id","Season","Gameweek","ParticipantId","TransferCost","SavedAt")
            VALUES ('00000000-0000-0000-0000-000000000002', '2026/27', 1, '00000000-0000-0000-0000-000000000001', 0, now());
            """);
        await database.RunAsync(script);
        Assert.Equal(before, await ReadOldDataAsync());

        // The result matches what the C# code expects.
        await using (var context = database.Open())
        {
            Assert.Empty(context.SavedTeams.SelectMany(team => team.Picks));
            Assert.Single(context.SavedTeams);
            Assert.Empty(context.SavedPlayers);
        }

        // Undo, twice, and once more forward.
        await database.RunAsync(undo);
        await database.RunAsync(undo);
        Assert.Equal(before, await ReadOldDataAsync());
        Assert.Equal(0L, await CountTablesAsync());

        await database.RunAsync(script);
        Assert.Equal(3L, await CountTablesAsync());

        Task<string> ReadOldDataAsync() => database.ReadAsync<string>("""
            SELECT concat(
                (SELECT json_agg(x) FROM "Payments" x), (SELECT json_agg(x) FROM "SharksParticipants" x),
                (SELECT json_agg(x) FROM "GameweekEntries" x), (SELECT json_agg(x) FROM "GameweekResults" x))
            """);

        Task<long> CountTablesAsync() => database.ReadAsync<long>("""
            SELECT count(*) FROM information_schema.tables
            WHERE table_schema = current_schema() AND table_name LIKE 'Saved%'
            """);
    }

    [Fact]
    public async Task Part_e_only_adds_two_tables_and_can_be_undone()
    {
        await using var database = await TestDatabase.CreateEmptyAsync();
        var script = ReadScript("part-e.sql");
        var undo = ReadScript("part-e-undo.sql");

        // It must stop when Part D is missing.
        await Assert.ThrowsAnyAsync<Exception>(() => database.RunAsync(script));

        await using (var context = database.Open())
        {
            await database.RunAsync(context.GetService<IMigrator>().GenerateScript(toMigration: "AddSavedPitches"));
        }

        await TestApi.AddMembersAsync(database, 1, 2);
        var before = await DescribeAsync();

        await database.RunAsync(script);
        await database.RunAsync(script);

        // The C# code can use them.
        await using (var context = database.Open())
        {
            Assert.Empty(context.PushPhones);
            Assert.Empty(context.PushSent);
        }

        await database.RunAsync(undo);
        await database.RunAsync(undo);
        Assert.Equal(before, await DescribeAsync());
        await database.RunAsync(script);

        // Every column of every table, every migration, and the members.
        Task<string> DescribeAsync() => database.ReadAsync<string>("""
            SELECT concat(
                (SELECT string_agg(concat(table_name, column_name, data_type, is_nullable), ',' ORDER BY table_name, column_name)
                    FROM information_schema.columns WHERE table_schema = current_schema()),
                (SELECT string_agg("MigrationId", ',' ORDER BY "MigrationId") FROM "__EFMigrationsHistory"),
                (SELECT json_agg(x ORDER BY "FplEntryId") FROM "SharksParticipants" x))
            """);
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

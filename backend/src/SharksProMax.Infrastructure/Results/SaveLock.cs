using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Results;

// Somebody else is saving this gameweek right now.
public class SaveBusyException(int gameweek)
    : Exception($"Another copy of the API is still saving gameweek {gameweek}.");

// A database transaction that only one copy of the API can have for a gameweek.
//
// Azure can stop the API in the middle of a save, for example when we deploy.
// Its unfinished work then stays open in the database, and the next save waited
// for it until it failed. Two things prevent that now:
// 1. The database throws unfinished work away when nothing happens for 20 seconds.
// 2. If the gameweek is still taken, we stop at once and say why.
public static class SaveLock
{
    public static async Task<IDbContextTransaction> BeginAsync(
        AppDbContext database, int gameweek, CancellationToken cancellationToken)
    {
        var transaction = await database.Database.BeginTransactionAsync(cancellationToken);

        try
        {
            // LOCAL: only for this transaction, so other work is not changed.
            await database.Database.ExecuteSqlRawAsync(
                "SET LOCAL idle_in_transaction_session_timeout = '20s'; SET LOCAL lock_timeout = '5s'",
                cancellationToken);

            // The number of the table keeps this lock apart from other ones.
            var isFree = await database.Database
                .SqlQuery<bool>($"""
                    SELECT pg_try_advisory_xact_lock('"SavedTeams"'::regclass::oid::int, {gameweek}) AS "Value"
                    """)
                .SingleAsync(cancellationToken);

            return isFree ? transaction : throw new SaveBusyException(gameweek);
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }
}

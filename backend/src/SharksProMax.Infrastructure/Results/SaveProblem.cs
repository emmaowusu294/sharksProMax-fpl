using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using SharksProMax.Infrastructure.Fpl;

namespace SharksProMax.Infrastructure.Results;

// Says in plain words why a gameweek could not be saved. The full error only
// goes to the log.
public static class SaveProblem
{
    // Postgres gives this code when it waited too long for a locked row.
    private const string LockTimeout = "55P03";

    public static string Explain(Exception exception)
    {
        for (var error = exception; error is not null; error = error.InnerException)
        {
            switch (error)
            {
                case SaveBusyException or DbException { SqlState: LockTimeout }:
                    return "Another save of this gameweek is not finished yet. Wait a minute and try again.";
                case FplUnavailableException:
                    return "FPL is not answering right now. Try again in a few minutes.";
                case TimeoutException:
                    return "The database took too long to answer. Try again in a minute.";
            }
        }

        return exception is DbUpdateException or DbException
            ? "The database did not accept it. The full error is in the API log."
            : "Something unexpected happened. The full error is in the API log.";
    }
}

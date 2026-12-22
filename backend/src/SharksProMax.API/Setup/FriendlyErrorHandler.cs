using Microsoft.AspNetCore.Diagnostics;
using SharksProMax.Infrastructure.Fpl;

namespace SharksProMax.API.Setup;

// Catches every error that nothing else caught. Visitors get a short, safe
// message, and the full details go only to our logs.
public class FriendlyErrorHandler : IExceptionHandler
{
    private readonly ILogger<FriendlyErrorHandler> _logger;

    public FriendlyErrorHandler(ILogger<FriendlyErrorHandler> logger)
    {
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext context,
        Exception exception,
        CancellationToken cancellationToken)
    {
        // The visitor closed the page. Nothing is wrong.
        if (exception is OperationCanceledException &&
            context.RequestAborted.IsCancellationRequested)
        {
            return true;
        }

        string message;

        if (exception is FplUnavailableException)
        {
            _logger.LogWarning(exception, "FPL is not available");

            // 503 means "try again later".
            context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            message = "FPL is not answering right now. Please try again in a few minutes.";
        }
        else
        {
            _logger.LogError(exception, "Something went wrong");

            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            message = "Something went wrong. Please try again.";
        }

        await context.Response.WriteAsJsonAsync(new { message }, cancellationToken);

        return true;
    }
}

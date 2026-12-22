using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace SharksProMax.API.Security;

// Each visitor gets 5 login tries every 15 minutes.
// This uses the rate limiter that comes with ASP.NET Core.
public static class LoginRateLimit
{
    public const string PolicyName = "admin-login";
    public const int TriesPerVisitor = 5;
    public const string TooManyMessage =
        "Too many attempts. Please wait 15 minutes and try again.";

    public static IServiceCollection AddLoginRateLimit(
        this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<FailedLoginGuard>();

        return services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            options.OnRejected = async (rejected, cancellationToken) =>
                await rejected.HttpContext.Response.WriteAsJsonAsync(
                    new { message = TooManyMessage },
                    cancellationToken);

            options.AddPolicy(PolicyName, context =>
            {
                var secret = context.RequestServices
                    .GetRequiredService<IConfiguration>()["Proxy:Secret"];

                // Every address gets its own counter.
                return RateLimitPartition.GetFixedWindowLimiter(
                    VisitorAddress.Get(context, secret),
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = TriesPerVisitor,
                        Window = TimeSpan.FromMinutes(15),
                        QueueLimit = 0
                    });
            });
        });
    }
}

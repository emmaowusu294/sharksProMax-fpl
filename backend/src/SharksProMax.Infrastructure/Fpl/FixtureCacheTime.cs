using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Fpl;

// Decides how long to remember a gameweek's fixtures and live points.
// About a minute while a match is on, and much longer when nothing happens.
public static class FixtureCacheTime
{
    private static readonly TimeSpan Live = TimeSpan.FromSeconds(60);
    private static readonly TimeSpan Quiet = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan AllFinished = TimeSpan.FromHours(1);
    private static readonly TimeSpan LongAgo = TimeSpan.FromDays(1);

    public static TimeSpan Get(
        IReadOnlyList<FplFixture> fixtures,
        DateTimeOffset now)
    {
        if (fixtures.Count > 0 && fixtures.All(fixture => fixture.Finished))
        {
            // A few days later nothing changes any more.
            return fixtures.Max(fixture => fixture.KickoffTime) < now.AddDays(-3)
                ? LongAgo
                : AllFinished;
        }

        var notOver = fixtures
            .Where(fixture => !fixture.Finished && !fixture.FinishedProvisional)
            .ToList();

        // A match is live if FPL says it started, or if kick-off has passed
        // and FPL has not caught up yet.
        if (notOver.Any(fixture =>
                fixture.Started || fixture.KickoffTime <= now))
        {
            return Live;
        }

        // Never sleep past the next kick-off.
        var untilNextKickoff = notOver
            .Where(fixture => fixture.KickoffTime is not null)
            .Select(fixture => fixture.KickoffTime!.Value - now)
            .DefaultIfEmpty(Quiet)
            .Min();

        if (untilNextKickoff < Live)
        {
            return Live;
        }

        return untilNextKickoff < Quiet ? untilNextKickoff : Quiet;
    }
}

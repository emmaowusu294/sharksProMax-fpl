using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Notifications;

public enum StoryMoment
{
    None,

    // One of the quiet times of the day, such as 12:00.
    Slot,

    // Matches are being played, so only big news.
    Live,

    // The last match of the day is over.
    Wrap
}

// What sort of day it is for stories. SlotStart is only there for a Slot.
public record StoryDay(StoryMoment Moment, bool HasMatches, int Most, DateTimeOffset? SlotStart = null);

// How many stories a phone may get. These are limits and not targets.
public static class StoryLimits
{
    private const string Normal = "story:";
    private const string Last = "wrap:";

    // "Just the best" only gets a story that is this strong, or nothing.
    private const double VeryBig = 90;

    private static readonly TimeSpan Gap = TimeSpan.FromMinutes(45);

    public static bool IsStory(PushSent sent) => sent.Kind.StartsWith(Normal) || sent.Kind.StartsWith(Last);

    public static string KindOf(StoryMoment moment, string type) =>
        (moment == StoryMoment.Wrap ? Last : Normal) + type;

    // sent: what this phone had today.
    public static bool MayHaveOne(string choice, IReadOnlyList<PushSent> sent, StoryDay day, DateTimeOffset now)
    {
        var today = sent.Where(item => item.SentAt.UtcDateTime.Date == now.UtcDateTime.Date).ToList();
        var stories = today.Where(IsStory).ToList();

        if (choice == StoryChoice.Off || day.Moment == StoryMoment.None || today.Any(item => now - item.SentAt < Gap))
        {
            return false;
        }

        // Which story of a match day is the best one is only clear after the last match.
        if (choice == StoryChoice.Best && (stories.Count > 0 || (day.HasMatches && day.Moment != StoryMoment.Wrap)))
        {
            return false;
        }

        // Stories in one message have one time, and count as one.
        return day.Moment switch
        {
            StoryMoment.Wrap => !stories.Any(item => item.Kind.StartsWith(Last)),
            StoryMoment.Slot when stories.Any(item => item.SentAt >= day.SlotStart) => false,
            _ => stories.Where(item => item.Kind.StartsWith(Normal)).DistinctBy(item => item.SentAt).Count() < day.Most
        };
    }

    // sent: also the older rows of these same stories.
    public static List<StoryOffer> Choose(
        IReadOnlyList<StoryOffer> offers, Func<StoryOffer, string> nameOf, string choice,
        IReadOnlyList<PushSent> sent, StoryDay day, DateTimeOffset now)
    {
        if (!MayHaveOne(choice, sent, day, now))
        {
            return [];
        }

        var typesToday = sent
            .Where(item => IsStory(item) && item.SentAt.UtcDateTime.Date == now.UtcDateTime.Date)
            .Select(item => item.Kind.Split(':')[1])
            .ToHashSet();
        var names = sent.Select(item => item.Message).ToHashSet();

        return offers
            .Where(offer => !typesToday.Contains(offer.Type) && !names.Contains(nameOf(offer)))
            .Where(offer => choice != StoryChoice.Best || offer.Score >= VeryBig)
            .DistinctBy(offer => offer.Type)
            // Two big things at the same moment go together in one message.
            .Take(day.Moment == StoryMoment.Live ? 2 : 1)
            .ToList();
    }
}

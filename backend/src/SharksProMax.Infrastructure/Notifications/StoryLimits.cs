using SharksProMax.Domain.Entities;

namespace SharksProMax.Infrastructure.Notifications;

public enum StoryMoment
{
    None,

    // One of the quiet times of the day, such as 12:00.
    Slot,

    // 10:00 on a day with matches, when the gameweek already has scores.
    Morning,

    // Matches are being played, so only big news.
    Live,

    // The last match of the day is over.
    Wrap
}

// What sort of day it is for stories. SlotStart is only there for a Slot and the
// Morning. Gameweek: the newest one that has started. Older ones are old news.
public record StoryDay(
    StoryMoment Moment, bool HasMatches, int Most, DateTimeOffset? SlotStart = null, int Gameweek = 0);

// How many stories a phone may get. These are limits and not targets.
public static class StoryLimits
{
    private const string Normal = "story:";
    private const string Last = "wrap:";

    // "Just the best" only gets a story that is this strong, or nothing.
    private const double VeryBig = 90;

    // How long it stays quiet after a message. News about me may come sooner.
    private static readonly TimeSpan Gap = TimeSpan.FromMinutes(45);
    private static readonly TimeSpan MyGap = TimeSpan.FromMinutes(15);

    // We look every five minutes, and never at exactly the same second. Without
    // this, 44:59 would mean another five minutes of waiting.
    private static readonly TimeSpan Slack = TimeSpan.FromMinutes(1);

    public static bool IsStory(PushSent sent) => sent.Kind.StartsWith(Normal) || sent.Kind.StartsWith(Last);

    public static string KindOf(StoryMoment moment, string type) =>
        (moment == StoryMoment.Wrap ? Last : Normal) + type;

    // Was the last message long enough ago?
    private static bool HasWaited(IReadOnlyList<PushSent> sent, bool isMine, DateTimeOffset now) =>
        sent.All(item => now - item.SentAt >= (isMine ? MyGap : Gap) - Slack);

    // Is there still room today? sent: what this phone had today.
    public static bool HasRoom(string choice, IReadOnlyList<PushSent> sent, StoryDay day, DateTimeOffset now)
    {
        var stories = sent.Where(item => IsStory(item) && IsToday(item, now)).ToList();

        if (choice == StoryChoice.Off || day.Moment == StoryMoment.None)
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
            StoryMoment.Slot or StoryMoment.Morning when stories.Any(item => item.SentAt >= day.SlotStart) => false,
            _ => stories.Where(item => item.Kind.StartsWith(Normal)).DistinctBy(item => item.SentAt).Count() < day.Most
        };
    }

    // A new leader, and the old one falling, are one event.
    private static string EventOf(string type) => type == "fallen-leader" ? "lead-change" : type;

    private static bool IsToday(PushSent sent, DateTimeOffset now) => sent.SentAt.UtcDateTime.Date == now.UtcDateTime.Date;

    // The number in front of a story: "17:goals:351-3-0".
    private static bool IsOld(StoryOffer offer, StoryDay day) =>
        int.TryParse(offer.Id.Split(':')[0], out var gameweek) && gameweek < day.Gameweek;

    // The stories for one message. When several teams went past me, or I went past
    // them, all of those are in it.
    // sent: also the older rows of these same stories.
    public static List<StoryOffer> Choose(
        IReadOnlyList<StoryOffer> offers, Func<StoryOffer, string> nameOf, string choice,
        IReadOnlyList<PushSent> sent, StoryDay day, DateTimeOffset now)
    {
        if (!HasRoom(choice, sent, day, now))
        {
            return [];
        }

        var typesToday = sent
            .Where(item => IsStory(item) && IsToday(item, now))
            .Select(item => EventOf(item.Kind.Split(':')[1]))
            .ToHashSet();
        var names = sent.Select(item => item.Message).ToHashSet();

        var good = offers
            // Once for each rival, and once for each type of all the others.
            .Where(offer => (offer.Rival is not null || !typesToday.Contains(EventOf(offer.Type))) && !names.Contains(nameOf(offer)))
            .Where(offer => !IsOld(offer, day))
            .Where(offer => choice != StoryChoice.Best || offer.Score >= VeryBig)
            .Where(offer => HasWaited([.. sent.Where(item => IsToday(item, now))], offer.Mine, now))
            .ToList();

        // Two big things at the same moment go together in one message.
        var types = good.Select(offer => offer.Type).DistinctBy(EventOf).Take(day.Moment == StoryMoment.Live ? 2 : 1).ToList();

        return types
            .SelectMany(type => good.Where(offer => offer.Type == type)
                .Where((offer, index) => index == 0 || offer.Rival is not null))
            .ToList();
    }
}

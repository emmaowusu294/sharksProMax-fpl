using System.Collections.Concurrent;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Notifications;

// What the background work remembers between two rounds. It may all get lost in
// a restart: the database knows what was sent.
public class PushMemory
{
    // The last answers of FPL, for when FPL is down.
    public SeasonInfo? Season { get; set; }

    public Dictionary<int, List<FplFixture>> Fixtures { get; } = [];

    public bool HasLookedForTables { get; set; }

    public DateTimeOffset NextLook { get; set; }

    // -1, so the first round always looks in the database.
    public int SeenNews { get; set; } = -1;

    // Somebody was ticked less than 2 minutes ago.
    public DateTimeOffset NextTick { get; set; } = DateTimeOffset.MaxValue;

    // Messages to everybody that are finished, so we do not ask the database again.
    public HashSet<string> Done { get; } = [];

    // Who we last knew in first place, and who was there on the last check.
    public int LeadersGameweek { get; set; }

    public HashSet<int>? Leaders { get; set; }

    public HashSet<int>? NewLeaders { get; set; }

    public DateTime CheckedLeagueOn { get; set; }

    // Who went past whom on the last check. It must still be true on the next one.
    public HashSet<string> Rivals { get; set; } = [];

    // A push service refused something, so we look again at this time.
    public DateTimeOffset RetryAt { get; set; } = DateTimeOffset.MaxValue;

    // How often each message was refused, so that we stop at some point.
    public ConcurrentDictionary<(Guid Phone, string Message), int> Refused { get; } = new();
}

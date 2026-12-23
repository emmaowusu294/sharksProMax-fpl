namespace SharksProMax.Domain.Entities;

// Says that a member is in for one gameweek. An admin ticks this.
public class GameweekEntry
{
    public Guid Id { get; set; }

    public string Season { get; set; } = "";

    public int Gameweek { get; set; }

    public Guid ParticipantId { get; set; }

    public SharksParticipant Participant { get; set; } = null!;

    public DateTimeOffset MarkedAt { get; set; }

    // Set when an admin takes the tick away. We keep the row instead of
    // deleting it, so we can always see when that happened.
    public DateTimeOffset? RemovedAt { get; set; }

    // The last time this was changed after the deadline, if ever.
    public DateTimeOffset? ChangedLateAt { get; set; }
}

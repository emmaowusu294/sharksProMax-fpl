namespace SharksProMax.Domain.Entities;

// One person in our league. The status is one of the words in ParticipantStatus.
public class SharksParticipant
{
    public Guid Id { get; set; }

    // The number FPL gives their team.
    public int FplEntryId { get; set; }

    public string Name { get; set; } = "";

    public string TeamName { get; set; } = "";

    public string Status { get; set; } = ParticipantStatus.Pending;

    // The first gameweek that counts for them. Earlier ones count as 0.
    // Both are empty until an admin approves them.
    public string? JoinedSeason { get; set; }

    public int? JoinedGameweek { get; set; }

    // When we first saved this person.
    public DateTimeOffset CreatedAt { get; set; }

    // When they last asked to join.
    public DateTimeOffset? RequestedAt { get; set; }

    public DateTimeOffset? ApprovedAt { get; set; }

    public DateTimeOffset? RemovedAt { get; set; }

    // Seasons look like "2026/27", so comparing the text also compares the years.
    public bool HasJoinedBy(string season, int gameweek)
    {
        if (JoinedSeason is null || JoinedGameweek is null)
        {
            return false;
        }

        var order = string.CompareOrdinal(JoinedSeason, season);

        return order < 0 || (order == 0 && JoinedGameweek <= gameweek);
    }
}

public static class ParticipantStatus
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Removed = "removed";
}

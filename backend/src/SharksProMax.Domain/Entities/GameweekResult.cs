namespace SharksProMax.Domain.Entities;

// One member's final score in one gameweek. We save it once FPL marks the
// gameweek final, and then it never changes.
public class GameweekResult
{
    public Guid Id { get; set; }

    // For example "2026/27".
    public string Season { get; set; } = "";

    public int Gameweek { get; set; }

    // The FPL month in whose table this score counts, such as "December". Empty
    // when it counts in no month table. See MonthRules.
    public string Month { get; set; } = "";

    public Guid ParticipantId { get; set; }

    public SharksParticipant Participant { get; set; } = null!;

    // False if they had no FPL team yet that week. Then every number is 0.
    public bool Played { get; set; }

    public int FplPoints { get; set; }

    public int TransferCost { get; set; }

    public int TripleCaptainExtra { get; set; }

    public int BenchBoostPoints { get; set; }

    public int SharksPoints { get; set; }

    public string? ChipUsed { get; set; }

    public string? CaptainName { get; set; }

    public DateTimeOffset SavedAt { get; set; }
}

namespace SharksProMax.Domain.Entities;

// The 15 players of one member in one finished gameweek. FPL deletes these when
// a new season starts, so we keep our own copy.
public class SavedTeam
{
    public Guid Id { get; set; }

    public string Season { get; set; } = "";

    public int Gameweek { get; set; }

    public Guid ParticipantId { get; set; }

    public SharksParticipant Participant { get; set; } = null!;

    // FPL's name, such as "3xc". Null when no chip was used.
    public string? Chip { get; set; }

    public int TransferCost { get; set; }

    public DateTimeOffset SavedAt { get; set; }

    public List<SavedPick> Picks { get; set; } = [];
}

public class SavedPick
{
    public Guid TeamId { get; set; }

    // 1 to 11 is the pitch, 12 to 15 is the bench.
    public int Position { get; set; }

    // Together with the season and the gameweek this finds the SavedPlayer.
    public int PlayerId { get; set; }

    // The captain and vice-captain the manager picked.
    public bool IsCaptain { get; set; }

    public bool IsViceCaptain { get; set; }

    // How often FPL counted him: 0, 1, 2 or 3. The one with 2 or 3 got the
    // double points, and that is not always the captain.
    public int Multiplier { get; set; }

    // Automatic substitution: the player whose place he took. Null for others.
    public int? CameInForId { get; set; }
}

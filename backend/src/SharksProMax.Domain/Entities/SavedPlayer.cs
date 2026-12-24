namespace SharksProMax.Domain.Entities;

// What one player did in one finished gameweek. Saved once, and shared by
// everybody who had him.
public class SavedPlayer
{
    public string Season { get; set; } = "";

    public int Gameweek { get; set; }

    // FPL's number for the player. It is only valid in this season.
    public int PlayerId { get; set; }

    public string Name { get; set; } = "";

    // The club he played for in that gameweek. Empty when FPL did not tell us.
    public string Club { get; set; } = "";

    public string ClubCode { get; set; } = "";

    // 1 goalkeeper, 2 defender, 3 midfielder, 4 forward.
    public int Role { get; set; }

    public int Points { get; set; }

    // JSON: his matches with the result, his minutes and where the points came
    // from. We only ever show this list as a whole, so it needs no own tables.
    public string Matches { get; set; } = "[]";
}

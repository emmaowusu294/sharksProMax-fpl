namespace SharksProMax.Application.Fpl.DTOs;

// Says which season memory is the newest one. The website asks this often and
// the whole memory only when the version is a new one.
public class SeasonMemoryVersionDto
{
    public string Season { get; set; } = string.Empty;

    // The newest gameweek that is final and saved.
    public int GameweekId { get; set; }

    public string Version { get; set; } = string.Empty;
}

// Every saved team of this season, for the season stories. Only finished
// gameweeks, so it can never show a new team before the deadline.
public class SeasonMemoryDto
{
    public string Season { get; set; } = string.Empty;

    public string Version { get; set; } = string.Empty;

    public IReadOnlyList<MemoryWeekDto> Weeks { get; set; } = [];

    // When each chip can be used. Empty when FPL did not tell us.
    public IReadOnlyList<ChipWindowDto> Chips { get; set; } = [];

    // The best player of the newest gameweek that none of us had. Null when we
    // do not know.
    public MemoryPlayerDto? Ignored { get; set; }
}

// For example: "3xc" from gameweek 1 to 19. FPL gives most chips twice.
public record ChipWindowDto(string Name, int FirstGameweek, int LastGameweek);

public class MemoryWeekDto
{
    public int GameweekId { get; set; }

    public IReadOnlyList<MemoryPlayerDto> Players { get; set; } = [];

    public IReadOnlyList<MemoryTeamDto> Teams { get; set; } = [];
}

// One player that at least one of us had in that gameweek.
public class MemoryPlayerDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    // The club in that gameweek. Empty when not known.
    public string Club { get; set; } = string.Empty;

    // 1 goalkeeper, 2 defender, 3 midfielder, 4 forward.
    public int Role { get; set; }

    public int Points { get; set; }

    // Counts of the whole gameweek with FPL's names, such as goals_scored.
    public IReadOnlyDictionary<string, int> Stats { get; set; } = new Dictionary<string, int>();

    public IReadOnlyList<MemoryMatchDto> Matches { get; set; } = [];
}

public record MemoryMatchDto(string Home, string Away, DateTimeOffset? KickoffTime, int Points);

public class MemoryTeamDto
{
    public int EntryId { get; set; }

    public string? Chip { get; set; }

    // Short lists, because there are thousands of them: player ID, position,
    // multiplier, armband (1 captain, 2 vice-captain, 0 nobody), and the ID of
    // the player whose place he took (0 for nobody).
    public IReadOnlyList<int[]> Picks { get; set; } = [];
}

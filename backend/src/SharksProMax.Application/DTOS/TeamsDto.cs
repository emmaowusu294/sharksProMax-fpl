namespace SharksProMax.Application.Fpl.DTOs;

// One or two teams in one gameweek, for the pitch and for comparing.
public class TeamsDto
{
    public int GameweekId { get; set; }

    // The newest gameweek whose deadline has passed. We never show a later one.
    public int LatestGameweekId { get; set; }

    public bool IsFinal { get; set; }

    // When we got the points from FPL.
    public DateTimeOffset UpdatedAt { get; set; }

    // When to ask again. Null when nothing changes any more.
    public int? RefreshSeconds { get; set; }

    public int? NextGameweekId { get; set; }

    public DateTimeOffset? NextDeadline { get; set; }

    // In the order that was asked for.
    public IReadOnlyList<TeamDto> Teams { get; set; } = [];
}

// How many of our teams had each player in one gameweek, also on the bench. A
// flyer uses it for "the player nobody else had".
public class OwnersDto
{
    public int GameweekId { get; set; }

    // Only teams with players.
    public int TeamCount { get; set; }

    // The number of teams for each player ID.
    public IReadOnlyDictionary<int, int> Owners { get; set; } = new Dictionary<int, int>();
}

public class TeamDto
{
    public int EntryId { get; set; }

    public string TeamName { get; set; } = string.Empty;

    public string ManagerName { get; set; } = string.Empty;

    // Why there is no team, for example "No FPL team yet". Otherwise null.
    public string? Note { get; set; }

    // The same score as in the table. Null when we do not know it yet.
    public int? SharksPoints { get; set; }

    public int TransferCost { get; set; }

    // FPL's name, such as "3xc" or "wildcard".
    public string? Chip { get; set; }

    // true when the players minus the transfer cost are exactly SharksPoints.
    public bool AddsUp { get; set; }

    // 11 on the pitch and 4 on the bench. Empty when there is a note.
    public IReadOnlyList<TeamPlayerDto> Players { get; set; } = [];

    // The automatic substitutions FPL made after the last match.
    public IReadOnlyList<TeamSubDto> Subs { get; set; } = [];
}

public class TeamSubDto
{
    public int InId { get; set; }

    public int OutId { get; set; }
}

public class TeamPlayerDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    // The club in that gameweek, "Arsenal" and "ARS". Empty when not known.
    public string Club { get; set; } = string.Empty;

    public string ClubCode { get; set; } = string.Empty;

    // 1 goalkeeper, 2 defender, 3 midfielder, 4 forward.
    public int Role { get; set; }

    // 1 to 11 is the pitch, 12 to 15 is the bench.
    public int Position { get; set; }

    // The captain and vice-captain the manager picked.
    public bool IsCaptain { get; set; }

    public bool IsViceCaptain { get; set; }

    // How often this player counts with OUR rules: 0, 1 or 2.
    public int Times { get; set; }

    // Points for one time.
    public int Points { get; set; }

    public IReadOnlyList<TeamPlayerMatchDto> Matches { get; set; } = [];
}

public class TeamPlayerMatchDto
{
    public int MatchId { get; set; }

    public string Home { get; set; } = string.Empty;

    public string Away { get; set; } = string.Empty;

    public int? HomeScore { get; set; }

    public int? AwayScore { get; set; }

    public DateTimeOffset? KickoffTime { get; set; }

    // "waiting", "playing" or "over".
    public string State { get; set; } = string.Empty;

    public int Minutes { get; set; }

    public IReadOnlyList<PointReasonDto> Reasons { get; set; } = [];
}

// For example: goals_scored, 2 goals, 10 points.
public class PointReasonDto
{
    public string Name { get; set; } = string.Empty;

    public int Count { get; set; }

    public int Points { get; set; }
}

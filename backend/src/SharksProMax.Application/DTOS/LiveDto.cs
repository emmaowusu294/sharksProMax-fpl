namespace SharksProMax.Application.Fpl.DTOs;

// Everything the live stories need, from one moment. The scores in Board and
// the player points come from the same FPL answer, so they always agree.
public class LiveDto
{
    public int GameweekId { get; set; }

    // One of the names in LivePhase.
    public string Phase { get; set; } = string.Empty;

    // When FPL gave us these numbers.
    public DateTimeOffset UpdatedAt { get; set; }

    // True when FPL is down and this is the last answer we kept.
    public bool IsOld { get; set; }

    // How long the website should wait before it asks again.
    public int RefreshSeconds { get; set; }

    // The next deadline that has not passed. Null after the last gameweek.
    public int? NextGameweekId { get; set; }

    public DateTimeOffset? NextDeadline { get; set; }

    // The same board as the gameweek table.
    public GameweekLeaderboardDto Board { get; set; } = new();

    public IReadOnlyList<LiveTeamDto> Teams { get; set; } = [];

    // Only players that at least one of our members has.
    public IReadOnlyList<LivePlayerDto> Players { get; set; } = [];

    public IReadOnlyList<LiveMatchDto> Matches { get; set; } = [];
}

public static class LivePhase
{
    // The gameweek is final, and the next deadline is still far away.
    public const string After = "after";

    // The gameweek is final, and the next deadline is close.
    public const string Before = "before";

    // The deadline has passed and no match has started.
    public const string Locked = "locked";

    public const string Live = "live";

    // Some matches are over and none is being played.
    public const string Between = "between";

    // All matches are over, and FPL still has to check the points.
    public const string Done = "done";
}

public class LiveTeamDto
{
    public int EntryId { get; set; }

    // 3xc, bboost, wildcard, freehit or null.
    public string? Chip { get; set; }

    public IReadOnlyList<LivePickDto> Picks { get; set; } = [];

    // Sharks points before the first match of the newest match day.
    // Null when that day is the first one.
    public int? PointsBeforeToday { get; set; }
}

public class LivePickDto
{
    public int PlayerId { get; set; }

    // 1 to 11 play, 12 to 15 are the bench.
    public int Position { get; set; }

    // How many times FPL counts the player: 0, 1, 2 or 3.
    public int Multiplier { get; set; }

    public bool IsCaptain { get; set; }

    public bool IsViceCaptain { get; set; }
}

public class LivePlayerDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Club { get; set; } = string.Empty;

    // 1 goalkeeper, 2 defender, 3 midfielder, 4 forward.
    public int Role { get; set; }

    public int Points { get; set; }

    // FPL's own letter: a = available, d = doubtful, i = injured,
    // s = suspended, u = unavailable, n = not allowed to play.
    public string Status { get; set; } = "a";

    // Chance to play the next gameweek in percent. Null when FPL does not say.
    public int? Chance { get; set; }

    // The matches of this player in this gameweek.
    public IReadOnlyList<LivePlayerMatchDto> Matches { get; set; } = [];
}

public class LivePlayerMatchDto
{
    public int MatchId { get; set; }

    public int Points { get; set; }

    // FPL's names, such as goals_scored, assists or saves, and how many.
    // Things that did not happen are left out.
    public IReadOnlyDictionary<string, int> Stats { get; set; } =
        new Dictionary<string, int>();
}

public class LiveMatchDto
{
    public int Id { get; set; }

    public string Home { get; set; } = string.Empty;

    public string Away { get; set; } = string.Empty;

    public int? HomeScore { get; set; }

    public int? AwayScore { get; set; }

    public DateTimeOffset? KickoffTime { get; set; }

    // "waiting", "playing" or "over".
    public string State { get; set; } = string.Empty;
}

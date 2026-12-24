namespace SharksProMax.Application.Fpl.DTOs;

// Every winner of one season, newest first.
public class WinnersDto
{
    public string Season { get; set; } = string.Empty;

    // False for older seasons. Their gameweeks have no pages any more.
    public bool IsCurrent { get; set; }

    // Every season with saved results, newest first.
    public IReadOnlyList<string> Seasons { get; set; } = [];

    public IReadOnlyList<GameweekWinnerDto> Gameweeks { get; set; } = [];

    // Only months whose last gameweek is final.
    public IReadOnlyList<MonthWinnerDto> Months { get; set; } = [];

    // Who won the most gameweeks. A shared win counts for everybody who shared it.
    public IReadOnlyList<WinnerTeamDto> MostWins { get; set; } = [];

    public int MostWinsCount { get; set; }
}

public class WinnerTeamDto
{
    public int EntryId { get; set; }

    public string TeamName { get; set; } = string.Empty;

    public string ManagerName { get; set; } = string.Empty;

    // Someone who left has no page any more.
    public bool HasLeft { get; set; }
}

public class GameweekWinnerDto
{
    public int GameweekId { get; set; }

    // The FPL month, such as "December".
    public string Month { get; set; } = string.Empty;

    // How many teams were in. 0 means that nobody wrote down who was in, and
    // then there is no winner. We never guess one.
    public int TeamsIn { get; set; }

    // More than one means a shared win. None while a score is still missing.
    public IReadOnlyList<WinnerTeamDto> Winners { get; set; } = [];

    public int? Points { get; set; }

    // Points ahead of the next team. Null for a shared win or a single team.
    public int? Gap { get; set; }
}

public class MonthWinnerDto
{
    public string Name { get; set; } = string.Empty;

    public int FirstGameweek { get; set; }

    public int LastGameweek { get; set; }

    public IReadOnlyList<WinnerTeamDto> Winners { get; set; } = [];

    public int Points { get; set; }

    public int? Gap { get; set; }
}

// For the weeks between two seasons, when FPL has no table yet.
public class SeasonBreakDto
{
    public string LastSeason { get; set; } = string.Empty;

    public string NewSeason { get; set; } = string.Empty;

    public DateTimeOffset? FirstDeadline { get; set; }

    // The first three places of last season. More rows when places are shared.
    public IReadOnlyList<SeasonPlaceDto> Top { get; set; } = [];
}

public class SeasonPlaceDto : WinnerTeamDto
{
    public int Rank { get; set; }

    public int Points { get; set; }
}

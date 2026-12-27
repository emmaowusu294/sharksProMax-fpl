using SharksProMax.Infrastructure.Fpl.Models;

namespace SharksProMax.Infrastructure.Fpl;

public record SeasonMonth(string Name, int FirstGameweek, int LastGameweek);

// What we need to know about the season, taken from FPL.
public record SeasonInfo(
    string Season,
    int LatestGameweek,
    int? NextGameweek,
    IReadOnlySet<int> FinalGameweeks,
    IReadOnlyDictionary<int, DateTimeOffset> Deadlines,
    IReadOnlyList<SeasonMonth> Months,

    // All matches of the newest gameweek are over. It may not be final yet.
    bool LatestIsFinished)
{
    public int LastFinalGameweek => FinalGameweeks.DefaultIfEmpty(0).Max();

    // The next deadline by the clock of now. NextGameweek can be a few minutes old.
    public (int Gameweek, DateTimeOffset Deadline)? Next(DateTimeOffset now) => Deadlines
        .Where(item => item.Value > now)
        .OrderBy(item => item.Key)
        .Select(item => ((int, DateTimeOffset)?)(item.Key, item.Value))
        .FirstOrDefault();

    public string GetMonth(int gameweek) =>
        Months.FirstOrDefault(month =>
            gameweek >= month.FirstGameweek && gameweek <= month.LastGameweek)?.Name ?? "";

    public static SeasonInfo From(FplBootstrapResponse bootstrap, DateTimeOffset now)
    {
        var events = bootstrap.Events;

        return new SeasonInfo(
            GetSeasonName(events[0].DeadlineTime),

            // The newest gameweek that has started. 0 before the season starts.
            events.FirstOrDefault(e => e.IsCurrent)?.Id ?? 0,

            events.FirstOrDefault(e => e.DeadlineTime > now)?.Id,
            events.Where(e => e.DataChecked).Select(e => e.Id).ToHashSet(),
            events.ToDictionary(e => e.Id, e => e.DeadlineTime),

            // FPL's list also has "Overall" and "Festive Fixtures",
            // so we keep only the names of real months.
            bootstrap.Phases
                .Where(phase => MonthNames.Contains(phase.Name))
                .Select(phase => new SeasonMonth(
                    phase.Name, phase.FirstGameweek, phase.LastGameweek))
                .ToList(),
            events.FirstOrDefault(e => e.IsCurrent)?.Finished ?? false);
    }

    // A season starts in August, so July 2026 or later gives "2026/27".
    public static string GetSeasonName(DateTimeOffset date)
    {
        var firstYear = date.Month >= 7 ? date.Year : date.Year - 1;

        return $"{firstYear}/{(firstYear + 1) % 100:00}";
    }

    private static readonly HashSet<string> MonthNames =
    [
        "January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"
    ];
}

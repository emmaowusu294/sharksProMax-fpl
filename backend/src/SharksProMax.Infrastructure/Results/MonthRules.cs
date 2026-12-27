using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;

namespace SharksProMax.Infrastructure.Results;

// The past never changes: a finished month keeps its table and its winner, also
// when a member is removed, comes back or starts fresh.
//
// For that, every saved score remembers in which month table it counts. When
// a month is finished, its table is:
// - whoever has a counting score in the last gameweek of that month,
// - with all their counting scores of that month.
// So nothing has to be asked from the list of members, which changes.
public static class MonthRules
{
    // Written in GameweekResult.Month when a score does not count in the month
    // table. For example of someone who was removed in the middle of a gameweek.
    public const string InNoMonth = "";

    // Is the last gameweek of this month final? "newest" is the newest gameweek
    // we know. Without FPL, a month is over when there is a later gameweek.
    public static bool IsOver(SeasonMonth month, int newest, SeasonInfo? fpl) =>
        fpl is not null
            ? fpl.FinalGameweeks.Contains(month.LastGameweek)
            : month.LastGameweek < newest || newest == SeasonArchive.LastGameweekOfSeason;

    // The moment we saved the last gameweek of a month. From then on its table
    // is fixed. Null when that has not happened yet.
    public static DateTimeOffset? GetClosedAt(
        IEnumerable<GameweekResult> results, int lastGameweek) =>
        results
            .Where(result => result.Gameweek == lastGameweek)
            .Min(result => (DateTimeOffset?)result.SavedAt);

    // Does a score that we save now count in the month table? Only for members,
    // and not for someone who was away when that month was finished.
    public static bool Counts(
        SharksParticipant member, string season, int gameweek, DateTimeOffset? closedAt) =>
        member.Status == ParticipantStatus.Approved
        && member.HasJoinedBy(season, gameweek)
        && (closedAt is null || member.ApprovedAt is null || member.ApprovedAt < closedAt);
}

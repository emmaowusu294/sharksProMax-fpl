using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Application.Scoring;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Results;

// Makes every leaderboard and the member page.
// It uses saved results first, and asks FPL only for what is not saved yet.
public class LeaderboardService
{
    private readonly AppDbContext _database;
    private readonly FplScoreReader _reader;
    private readonly MemberNames _names;

    public LeaderboardService(
        AppDbContext database,
        FplScoreReader reader,
        MemberNames names)
    {
        _database = database;
        _reader = reader;
        _names = names;
    }

    // gameweek = null means "the newest one".
    // Gives null if there is nothing to show for that gameweek.
    public async Task<GameweekLeaderboardDto?> GetGameweekAsync(
        int? gameweek,
        CancellationToken cancellationToken)
    {
        var board = await LoadAsync(
            season =>
            {
                var chosen = gameweek ?? season.Latest;
                return chosen >= 1 && chosen <= season.Latest ? (chosen, chosen) : null;
            },
            cancellationToken,
            table: Table.Gameweek);

        if (board is null || board.Weeks.Count == 0)
        {
            return null;
        }

        var chosenGameweek = board.LastGameweek;

        var entrantIds = await _database.GameweekEntries
            .Where(entry => entry.Season == board.Season
                && entry.Gameweek == chosenGameweek
                && entry.RemovedAt == null)
            .Select(entry => entry.ParticipantId)
            .ToHashSetAsync(cancellationToken);

        // Who played that week stays in its table, also after leaving.
        var everyone = board.Weeks
            .Select(week => week.Score.SharksPoints)
            .ToList();

        var entrants = board.Weeks
            .Where(week => entrantIds.Contains(week.Member.Id))
            .ToList();

        var entrantPoints = entrants
            .Select(week => week.Score.SharksPoints)
            .ToList();

        var rows = board.Weeks
            .Select(week =>
            {
                var isIn = entrantIds.Contains(week.Member.Id);
                var points = week.Score.SharksPoints;

                return new LeaderboardEntryDto
                {
                    EntryId = week.Member.FplEntryId,
                    ManagerName = week.Member.Name,
                    TeamName = week.Member.TeamName,
                    IsIn = isIn,
                    HasLeft = !IsApproved(week.Member),
                    Rank = SharksScoring.GetRank(points, everyone),
                    EntrantRank = isIn
                        ? SharksScoring.GetRank(points, entrantPoints)
                        : null,
                    ChipUsed = week.Chip,
                    FplPoints = week.Score.FplPoints,
                    TransferCost = week.Score.TransferCost,
                    TripleCaptainExtra = week.Score.TripleCaptainExtra,
                    BenchBoostPoints = week.Score.BenchBoostPoints,
                    SharksPoints = points,
                    IsProvisional = week.Score.IsProvisional,
                    Note = week.Note
                };
            })
            // Teams with the same score are in order of their names.
            .OrderBy(row => row.Rank ?? int.MaxValue)
            .ThenBy(row => row.TeamName)
            .ThenBy(row => row.EntryId)
            .ToList();

        // The winner is final only when every entrant's score is final.
        var winnerIsFinal = entrants.Count > 0
            && entrants.All(week => !week.Score.IsProvisional);

        // Before the first match everyone has 0, so nobody is leading yet.
        var hasLeader = winnerIsFinal || entrantPoints.Any(points => points > 0);

        return new GameweekLeaderboardDto
        {
            GameweekId = chosenGameweek,
            LastUpdated = GetOldestUpdate(board.Weeks),
            IsProvisional = rows.Any(row => row.IsProvisional),
            IsSavedCopy = board.IsSavedCopy,
            HasEntries = entrants.Count > 0,
            WinnerIsFinal = winnerIsFinal,
            Winners = hasLeader
                ? rows.Where(row => row.EntrantRank == 1).Select(row => row.EntryId).ToList()
                : [],
            Entries = rows
        };
    }

    // month = null means the whole season.
    public async Task<PeriodLeaderboardDto?> GetPeriodAsync(
        string? month,
        CancellationToken cancellationToken)
    {
        SeasonMonth? found = null;

        var board = await LoadAsync(
            season =>
            {
                if (month is null)
                {
                    return season.Latest >= 1 ? (1, season.Latest) : null;
                }

                found = season.Months.FirstOrDefault(m =>
                    string.Equals(m.Name, month, StringComparison.OrdinalIgnoreCase));

                return found is null || found.FirstGameweek > season.Latest
                    ? null
                    : (found.FirstGameweek, Math.Min(found.LastGameweek, season.Latest));
            },
            cancellationToken,
            monthOf: () => found);

        if (board is null)
        {
            return null;
        }

        var members = board.Weeks
            .GroupBy(week => week.Member.Id)
            .Select(weeks => new
            {
                weeks.First().Member,
                Total = SharksScoring.GetSeasonTotal(weeks.Select(week => week.Score)),
                Zeros = GetZeros(weeks)
            })
            .ToList();

        var totals = members.Select(member => member.Total).ToList();
        var isProvisional = board.Weeks.Any(week => week.Score.IsProvisional);

        return new PeriodLeaderboardDto
        {
            Title = found?.Name ?? board.Season,
            FirstGameweek = board.FirstGameweek,
            LastGameweek = board.LastGameweek,
            LastUpdated = GetOldestUpdate(
                board.Weeks.Where(week => week.Gameweek == board.LastGameweek)),
            IsProvisional = isProvisional,
            IsSavedCopy = board.IsSavedCopy,
            IsMonthFinal = found is not null
                && !board.IsSavedCopy
                && !isProvisional
                && board.LastGameweek == found.LastGameweek,
            Months = board.Months,
            Entries = members
                .Select(member => new PeriodEntryDto
                {
                    EntryId = member.Member.FplEntryId,
                    ManagerName = member.Member.Name,
                    TeamName = member.Member.TeamName,
                    Rank = SharksScoring.GetRank(member.Total, totals),
                    SharksPoints = member.Total,
                    HasLeft = !IsApproved(member.Member),
                    ZeroGameweeks = board.IsClosedMonth ? member.Zeros : null,
                    Note = WriteZeros(member.Zeros)
                })
                .OrderBy(row => row.Rank ?? int.MaxValue)
                .ThenBy(row => row.TeamName)
                .ThenBy(row => row.EntryId)
                .ToList()
        };
    }

    public async Task<MemberDto?> GetMemberAsync(
        int entryId,
        CancellationToken cancellationToken)
    {
        var member = await _database.SharksParticipants
            .AsNoTracking()
            .FirstOrDefaultAsync(
                person => person.FplEntryId == entryId
                    && person.Status == ParticipantStatus.Approved,
                cancellationToken);

        if (member is null)
        {
            return null;
        }

        await _names.UseNewestAsync([member], cancellationToken);

        var board = await LoadAsync(
            season => season.Latest >= 1 ? (1, season.Latest) : null,
            cancellationToken,
            table: Table.Member,
            captainFor: member.Id);

        var weeks = new List<MemberWeekDto>();
        int? seasonPoints = 0;
        int? previousRank = null;
        var memberCount = 0;

        if (board is not null)
        {
            // Everyone's running total, so we know the rank after each week.
            var totals = new Dictionary<Guid, int?>();

            var gameweeks = board.Weeks
                .GroupBy(week => week.Gameweek)
                .OrderBy(group => group.Key);

            foreach (var gameweek in gameweeks)
            {
                foreach (var week in gameweek)
                {
                    totals[week.Member.Id] =
                        totals.GetValueOrDefault(week.Member.Id, 0)
                            + (week.CountsAsZero ? 0 : week.Score.SharksPoints);
                }

                var mine = gameweek.Single(week => week.Member.Id == member.Id);
                var rank = SharksScoring.GetRank(totals[member.Id], totals.Values);

                seasonPoints = totals[member.Id];
                memberCount = totals.Count;

                weeks.Add(new MemberWeekDto
                {
                    GameweekId = gameweek.Key,
                    FplPoints = mine.Score.FplPoints,
                    TransferCost = mine.Score.TransferCost,
                    TripleCaptainExtra = mine.Score.TripleCaptainExtra,
                    BenchBoostPoints = mine.Score.BenchBoostPoints,
                    SharksPoints = mine.Score.SharksPoints,
                    ChipUsed = mine.Chip,
                    CaptainName = mine.CaptainName,
                    IsProvisional = mine.Score.IsProvisional,
                    Note = mine.Note,
                    SeasonRank = rank,

                    // From 5th to 3rd is 5 - 3 = 2 places up.
                    RankChange = previousRank - rank
                });

                previousRank = rank;
            }
        }

        return new MemberDto
        {
            EntryId = member.FplEntryId,
            ManagerName = member.Name,
            TeamName = member.TeamName,
            Season = board?.Season ?? "",
            SeasonPoints = seasonPoints,
            SeasonRank = weeks.LastOrDefault()?.SeasonRank,
            MemberCount = memberCount,
            LastUpdated = board is null
                ? null
                : GetOldestUpdate(board.Weeks.Where(week => week.Gameweek == board.LastGameweek)),
            IsSavedCopy = board?.IsSavedCopy ?? false,
            Weeks = weeks
        };
    }

    // Which table we are making. They do not all show the same people.
    private enum Table
    {
        // Everybody who played that gameweek, also who has left since then.
        Gameweek,

        // Members only. A finished month is different: see MonthRules.
        Period,

        // Members only, and the one of "captainFor" with more details.
        Member
    }

    // What the "choose" functions above can look at to pick their gameweeks.
    private record SeasonView(
        string Season,
        int Latest,
        IReadOnlyList<SeasonMonth> Months);

    private record Board(
        string Season,
        int FirstGameweek,
        int LastGameweek,
        bool IsSavedCopy,
        bool IsClosedMonth,
        IReadOnlyList<string> Months,
        IReadOnlyList<MemberWeek> Weeks);

    private async Task<Board?> LoadAsync(
        Func<SeasonView, (int First, int Last)?> choose,
        CancellationToken cancellationToken,
        Table table = Table.Period,
        Guid? captainFor = null,
        Func<SeasonMonth?>? monthOf = null)
    {
        var season = await _reader.TryGetSeasonAsync(cancellationToken);

        if (season is not null)
        {
            var view = new SeasonView(season.Season, season.LatestGameweek, season.Months);
            var range = choose(view);

            if (range is null)
            {
                return null;
            }

            var (weeks, isClosed) = await LoadWeeksAsync(
                view, range.Value.First, range.Value.Last, season,
                table, captainFor, monthOf?.Invoke(), cancellationToken);

            // If FPL gave us nothing at all for the newest gameweek, it has
            // just gone down, so carry on below with saved results.
            var newest = weeks.Where(week => week.Gameweek == range.Value.Last).ToList();

            if (newest.Count == 0 || newest.Any(week => week.Score.SharksPoints is not null))
            {
                return MakeBoard(view, range.Value, weeks, isClosed, isSavedCopy: false);
            }
        }

        // FPL is down. Use only what we saved.
        var saved = await GetSavedSeasonAsync(cancellationToken)
            ?? throw new FplUnavailableException("scores (nothing is saved yet)");

        // The chosen gameweek may be newer than the last one we saved.
        var savedRange = choose(saved) ?? throw new FplUnavailableException("this gameweek");

        var (savedWeeks, isSavedClosed) = await LoadWeeksAsync(
            saved, savedRange.First, savedRange.Last, null,
            table, null, monthOf?.Invoke(), cancellationToken);

        return MakeBoard(saved, savedRange, savedWeeks, isSavedClosed, isSavedCopy: true);
    }

    private static Board MakeBoard(
        SeasonView view,
        (int First, int Last) range,
        IReadOnlyList<MemberWeek> weeks,
        bool isClosedMonth,
        bool isSavedCopy) =>
        new(view.Season,
            range.First,
            range.Last,
            isSavedCopy,
            isClosedMonth,
            view.Months
                .Where(month => month.FirstGameweek <= view.Latest)
                .Select(month => month.Name)
                .ToList(),
            weeks);

    // Works out the season and its months from our saved results.
    private async Task<SeasonView?> GetSavedSeasonAsync(
        CancellationToken cancellationToken)
    {
        var gameweeks = await _database.GameweekResults
            .Where(result => result.Month != MonthRules.InNoMonth)
            .Select(result => new { result.Season, result.Gameweek, result.Month })
            .Distinct()
            .ToListAsync(cancellationToken);

        if (gameweeks.Count == 0)
        {
            return null;
        }

        var season = gameweeks.Max(gameweek => gameweek.Season)!;
        var thisSeason = gameweeks.Where(gameweek => gameweek.Season == season).ToList();

        return new SeasonView(
            season,
            thisSeason.Max(gameweek => gameweek.Gameweek),
            thisSeason
                .GroupBy(gameweek => gameweek.Month)
                .Select(month => new SeasonMonth(
                    month.Key,
                    month.Min(gameweek => gameweek.Gameweek),
                    month.Max(gameweek => gameweek.Gameweek)))
                .OrderBy(month => month.FirstGameweek)
                .ToList());
    }

    private async Task<(List<MemberWeek> Weeks, bool IsClosedMonth)> LoadWeeksAsync(
        SeasonView view,
        int first,
        int last,
        SeasonInfo? fpl,
        Table table,
        Guid? captainFor,
        SeasonMonth? month,
        CancellationToken cancellationToken)
    {
        var savedResults = await _database.GameweekResults
            .AsNoTracking()
            .Where(result => result.Season == view.Season
                && result.Gameweek >= first
                && result.Gameweek <= last)
            .ToDictionaryAsync(
                result => (result.ParticipantId, result.Gameweek),
                cancellationToken);

        // The scores of these people stay in a gameweek table for ever.
        var entrantIds = table == Table.Gameweek
            ? await _database.GameweekEntries
                .Where(entry => entry.Season == view.Season
                    && entry.Gameweek >= first
                    && entry.Gameweek <= last
                    && entry.RemovedAt == null)
                .Select(entry => entry.ParticipantId)
                .ToHashSetAsync(cancellationToken)
            : [];

        // When was this month finished? Null: it can still change.
        var closedAt = month is not null && MonthRules.IsOver(month, view.Latest, fpl)
            ? MonthRules.GetClosedAt(savedResults.Values, month.LastGameweek)
            : null;

        // These people are in the table, whether they are a member or not.
        var pastIds = closedAt is not null
            ? savedResults.Values
                .Where(result => result.Gameweek == last && result.Month == month!.Name)
                .Select(result => result.ParticipantId)
                .ToHashSet()
            : table == Table.Gameweek
                ? savedResults.Keys.Select(key => key.ParticipantId).Union(entrantIds).ToHashSet()
                : [];

        var members = await _database.SharksParticipants
            .AsNoTracking()
            .Where(member => member.Status == ParticipantStatus.Approved
                || pastIds.Contains(member.Id))
            .ToListAsync(cancellationToken);

        if (closedAt is not null)
        {
            // Plus a member whose last score is not saved yet.
            members = members
                .Where(member => pastIds.Contains(member.Id)
                    || (!savedResults.ContainsKey((member.Id, last))
                        && MonthRules.Counts(member, view.Season, last, closedAt)))
                .ToList();
        }

        await _names.UseNewestAsync(members, cancellationToken);

        var weeks = new ConcurrentBag<MemberWeek>();

        var jobs = members.SelectMany(member =>
            Enumerable.Range(first, last - first + 1)
                .Select(gameweek => (Member: member, Gameweek: gameweek)));

        // FplHealth makes sure only 4 of these talk to FPL at once.
        await Parallel.ForEachAsync(
            jobs,
            new ParallelOptions
            {
                MaxDegreeOfParallelism = 8,
                CancellationToken = cancellationToken
            },
            async (job, _) =>
            {
                var (member, gameweek) = job;
                var saved = savedResults.GetValueOrDefault((member.Id, gameweek));

                if (closedAt is not null)
                {
                    if (saved is not null)
                    {
                        weeks.Add(saved.Month == month!.Name
                            ? MemberWeek.From(member, saved)
                            : MemberWeek.NotCounted(member, gameweek));
                        return;
                    }

                    if (!MonthRules.Counts(member, view.Season, gameweek, closedAt))
                    {
                        weeks.Add(MemberWeek.NotCounted(member, gameweek));
                        return;
                    }
                }
                else if (table == Table.Gameweek && saved is not null)
                {
                    // Someone who starts fresh gets 0 for older weeks in the
                    // month and the season. But the table of an old gameweek
                    // keeps the real score, or an old win could disappear.
                    weeks.Add(MemberWeek.From(member, saved));
                    return;
                }
                else if (!member.HasJoinedBy(view.Season, gameweek) && !entrantIds.Contains(member.Id))
                {
                    weeks.Add(saved is { Played: true } && member.Id == captainFor
                        ? MemberWeek.BeforeNewStart(member, saved)
                        : MemberWeek.NotJoinedYet(member, gameweek));
                    return;
                }

                if (saved is not null)
                {
                    weeks.Add(MemberWeek.From(member, saved));
                }
                else if (fpl is null)
                {
                    weeks.Add(MemberWeek.Unknown(member, gameweek));
                }
                else
                {
                    var week = await _reader.ReadAsync(
                        member.FplEntryId, gameweek, fpl, needsCaptain: member.Id == captainFor);

                    weeks.Add(week.Played
                        ? new MemberWeek(
                            member, gameweek, week.Score, week.Chip, week.CaptainName,
                            null, CountsAsZero: false, week.FetchedAt)
                        : MemberWeek.NoTeamYet(member, gameweek, week.FetchedAt));
                }
            });

        return (weeks.ToList(), closedAt is not null);
    }

    private static bool IsApproved(SharksParticipant member) =>
        member.Status == ParticipantStatus.Approved;

    private static DateTimeOffset? GetOldestUpdate(IEnumerable<MemberWeek> weeks) =>
        weeks.Min(week => week.UpdatedAt);

    private static List<int> GetZeros(IEnumerable<MemberWeek> weeks) =>
        weeks
            .Where(week => week.CountsAsZero)
            .Select(week => week.Gameweek)
            .Order()
            .ToList();

    private static string? WriteZeros(List<int> zeros)
    {
        return zeros.Count switch
        {
            0 => null,
            1 => $"Gameweek {zeros[0]} counts as 0 (joined later)",
            _ => $"Gameweeks {zeros[0]} to {zeros[^1]} count as 0 (joined later)"
        };
    }
}

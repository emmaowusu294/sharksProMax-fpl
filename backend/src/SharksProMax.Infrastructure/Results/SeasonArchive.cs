using Microsoft.EntityFrameworkCore;
using SharksProMax.Application.Fpl.DTOs;
using SharksProMax.Application.Scoring;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Members;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Results;

// Looks back at a season, using only what we saved ourselves. That way it also
// works for older seasons that FPL has forgotten.
public class SeasonArchive
{
    public const int LastGameweekOfSeason = 38;

    private readonly AppDbContext _database;
    private readonly FplScoreReader _reader;
    private readonly MemberNames _names;

    public SeasonArchive(AppDbContext database, FplScoreReader reader, MemberNames names)
    {
        _database = database;
        _reader = reader;
        _names = names;
    }

    // season = null means the newest one with results. Null when there is none.
    public async Task<WinnersDto?> GetWinnersAsync(
        string? season, CancellationToken cancellationToken)
    {
        var seasons = await GetSeasonsAsync(cancellationToken);
        var chosen = season ?? seasons.FirstOrDefault();

        if (chosen is null || !seasons.Contains(chosen))
        {
            return null;
        }

        // Null when FPL is down.
        var fpl = await _reader.TryGetSeasonAsync(cancellationToken);
        var isCurrent = chosen == (fpl?.Season ?? seasons[0]);
        var results = await LoadAsync(chosen, isCurrent, cancellationToken);

        var entrants = (await _database.GameweekEntries
            .Where(entry => entry.Season == chosen && entry.RemovedAt == null)
            .Select(entry => new { entry.Gameweek, entry.ParticipantId })
            .ToListAsync(cancellationToken))
            .ToLookup(entry => entry.Gameweek, entry => entry.ParticipantId);

        var gameweeks = results
            .Select(result => result.Gameweek)
            .Distinct()
            .OrderDescending()
            .Select(gameweek => FindWinner(gameweek, entrants[gameweek].ToHashSet(), results))
            .ToList();

        var wins = gameweeks
            .SelectMany(gameweek => gameweek.Winners)
            .GroupBy(winner => winner.EntryId)
            .ToList();
        var most = wins.Select(group => group.Count()).DefaultIfEmpty(0).Max();

        return new WinnersDto
        {
            Season = chosen,
            IsCurrent = isCurrent,
            Seasons = seasons,
            Gameweeks = gameweeks,
            Months = FindMonths(
                chosen, seasons[0], results, fpl?.Season == chosen ? fpl : null,
                isCurrent
                    ? await _database.SharksParticipants
                        .AsNoTracking()
                        .Where(member => member.Status == ParticipantStatus.Approved)
                        .ToListAsync(cancellationToken)
                    : []),
            MostWinsCount = most,
            MostWins = wins
                .Where(group => group.Count() == most)
                .Select(group => group.First())
                .OrderBy(team => team.TeamName)
                .ToList()
        };
    }

    // Only when FPL has started a new season and nobody has played yet.
    // Otherwise null, because then there is a normal table.
    public async Task<SeasonBreakDto?> GetBreakAsync(CancellationToken cancellationToken)
    {
        var fpl = await _reader.TryGetSeasonAsync(cancellationToken);

        if (fpl is null || fpl.LatestGameweek > 0)
        {
            return null;
        }

        var last = (await GetSeasonsAsync(cancellationToken))
            .FirstOrDefault(season => season != fpl.Season);
        var results = last is null ? [] : await LoadAsync(last, isCurrent: false, cancellationToken);
        var totals = GetTotals(last ?? "", results);

        return new SeasonBreakDto
        {
            LastSeason = last ?? "",
            NewSeason = fpl.Season,
            FirstDeadline = fpl.NextGameweek is { } next ? fpl.Deadlines[next] : null,
            Top = totals
                .Select(row => (row.Member, row.Points, Rank: 1 + totals.Count(other => other.Points > row.Points)))
                .Where(row => row.Rank <= 3)
                .OrderBy(row => row.Rank)
                .ThenBy(row => row.Member.TeamName)
                .Select(row => new SeasonPlaceDto
                {
                    EntryId = row.Member.FplEntryId,
                    TeamName = row.Member.TeamName,
                    ManagerName = row.Member.Name,
                    HasLeft = row.Member.Status != ParticipantStatus.Approved,
                    Rank = row.Rank,
                    Points = row.Points
                })
                .ToList()
        };
    }

    private Task<List<string>> GetSeasonsAsync(CancellationToken cancellationToken) =>
        _database.GameweekResults
            .Select(result => result.Season)
            .Distinct()
            .OrderDescending()
            .ToListAsync(cancellationToken);

    private async Task<List<GameweekResult>> LoadAsync(
        string season, bool isCurrent, CancellationToken cancellationToken)
    {
        // One copy of every person, so they all get their newest name.
        var results = await _database.GameweekResults
            .AsNoTrackingWithIdentityResolution()
            .Include(result => result.Participant)
            .Where(result => result.Season == season)
            .ToListAsync(cancellationToken);

        // FPL gives the team numbers to other people every season, so an old
        // season keeps the names we saved.
        if (isCurrent)
        {
            await _names.UseNewestAsync(
                results.Select(result => result.Participant).Distinct(), cancellationToken);
        }

        return results;
    }

    private static GameweekWinnerDto FindWinner(
        int gameweek, HashSet<Guid> entrantIds, List<GameweekResult> results)
    {
        var entrants = results
            .Where(result => result.Gameweek == gameweek && entrantIds.Contains(result.ParticipantId))
            .Select(result => (result.Participant, result.SharksPoints))
            .ToList();

        var month = results.First(result => result.Gameweek == gameweek && result.Month != MonthRules.InNoMonth).Month;

        // A score is still missing, so we do not know the winner yet.
        if (entrants.Count != entrantIds.Count)
        {
            return new GameweekWinnerDto
            {
                GameweekId = gameweek,
                Month = month,
                TeamsIn = entrantIds.Count
            };
        }

        var (winners, points, gap) = FindBest(entrants);

        return new GameweekWinnerDto
        {
            GameweekId = gameweek,
            Month = month,
            TeamsIn = entrants.Count,
            Winners = winners,
            Points = entrants.Count > 0 ? points : null,
            Gap = gap
        };
    }

    private static List<MonthWinnerDto> FindMonths(
        string season, string newestSeason, List<GameweekResult> results, SeasonInfo? fpl,
        List<SharksParticipant> members)
    {
        var newest = results.Max(result => result.Gameweek);

        return results
            .Where(result => result.Month != MonthRules.InNoMonth)
            .GroupBy(result => result.Month)
            .Select(month => (
                Name: month.Key,
                First: month.Min(result => result.Gameweek),
                Last: month.Max(result => result.Gameweek),
                Results: month.ToList()))
            // FPL knows how long a month is. Without FPL, a month is over when
            // we have a later gameweek, or when the season is over.
            .Where(month =>
                fpl?.Months.FirstOrDefault(item => item.Name == month.Name) is { } known
                    ? known.LastGameweek == month.Last && fpl.FinalGameweeks.Contains(month.Last)
                    : month.Last < newest || newest == LastGameweekOfSeason || season != newestSeason)
            // A score of a member is still missing, so we do not know yet.
            .Where(month => !IsMissingScores(season, month.First, month.Last, results, members))
            .OrderByDescending(month => month.Last)
            .Select(month =>
            {
                var (winners, points, gap) = FindBest(GetMonthTotals(month.Results, month.Last));

                return new MonthWinnerDto
                {
                    Name = month.Name,
                    FirstGameweek = month.First,
                    LastGameweek = month.Last,
                    Winners = winners,
                    Points = points,
                    Gap = gap
                };
            })
            .Where(month => month.Winners.Count > 0)
            .ToList();
    }

    // The table of a finished month, by the rule of MonthRules. It does not
    // matter who is a member now.
    private static List<(SharksParticipant Member, int Points)> GetMonthTotals(
        List<GameweekResult> month, int lastGameweek)
    {
        var ids = month
            .Where(result => result.Gameweek == lastGameweek)
            .Select(result => result.ParticipantId)
            .ToHashSet();

        return month
            .Where(result => ids.Contains(result.ParticipantId))
            .GroupBy(result => result.ParticipantId)
            .Select(weeks => (weeks.First().Participant, weeks.Sum(week => week.SharksPoints)))
            .ToList();
    }

    private static bool IsMissingScores(
        string season, int first, int last, List<GameweekResult> results, List<SharksParticipant> members)
    {
        var closedAt = MonthRules.GetClosedAt(results, last);
        var saved = results.Select(result => (result.ParticipantId, result.Gameweek)).ToHashSet();

        return members.Any(member => Enumerable.Range(first, last - first + 1).Any(gameweek =>
            MonthRules.Counts(member, season, gameweek, closedAt) && !saved.Contains((member.Id, gameweek))));
    }

    // The table of an old season: whoever was a member at the end of it. They can
    // be removed by now, and that must not change who won. Gameweeks from before
    // they joined count as 0.
    private static List<(SharksParticipant Member, int Points)> GetTotals(
        string season, List<GameweekResult> results)
    {
        var last = results.Select(result => result.Gameweek).DefaultIfEmpty().Max();
        var memberIds = results
            .Where(result => result.Gameweek == last && result.Month != MonthRules.InNoMonth)
            .Select(result => result.ParticipantId)
            .ToHashSet();

        return results
            .Where(result => memberIds.Contains(result.ParticipantId))
            .GroupBy(result => result.ParticipantId)
            .Select(weeks => (
                weeks.First().Participant,
                // Someone who started fresh in a later season keeps the old one.
                weeks.Where(week => week.Participant.HasJoinedBy(season, week.Gameweek)
                        || string.CompareOrdinal(week.Participant.JoinedSeason, season) > 0)
                    .Sum(week => week.SharksPoints)))
            .ToList();
    }

    private static (List<WinnerTeamDto> Winners, int Points, int? Gap) FindBest(
        List<(SharksParticipant Member, int Points)> rows)
    {
        if (rows.Count == 0)
        {
            return ([], 0, null);
        }

        var best = rows.Max(row => row.Points);
        var winners = rows
            .Where(row => row.Points == best)
            .Select(row => new WinnerTeamDto
            {
                EntryId = row.Member.FplEntryId,
                TeamName = row.Member.TeamName,
                ManagerName = row.Member.Name,
                HasLeft = row.Member.Status != ParticipantStatus.Approved
            })
            .OrderBy(team => team.TeamName)
            .ToList();

        return (winners, best, winners.Count == 1 && rows.Count > 1
            ? best - rows.Where(row => row.Points < best).Max(row => row.Points)
            : null);
    }
}

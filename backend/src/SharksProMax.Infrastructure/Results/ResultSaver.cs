using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Persistence;
using SharksProMax.Infrastructure.Teams;

namespace SharksProMax.Infrastructure.Results;

// How many scores and pitches a finished gameweek has, and how many are missing.
public record SavedGameweek(int GameweekId, int Saved, int Missing, int PitchesMissing);

public enum SaveAgainResult
{
    Saved,
    NotFinal,

    // FPL did not give us everything, so nothing was changed.
    Incomplete
}

// Saves final scores and pitches in our database.
public class ResultSaver
{
    // The automatic save and the admin button could run at the same moment.
    // This lets only one of them work at a time.
    private static readonly SemaphoreSlim OneAtATime = new(1);

    // The website gives up on a long wait, so we answer before that.
    private static readonly TimeSpan LongestWait = TimeSpan.FromSeconds(15);

    private readonly AppDbContext _database;
    private readonly FplScoreReader _reader;
    private readonly FplApi _fplApi;
    private readonly PitchSaver _pitches;
    private readonly CorrectionFinder _corrections;
    private readonly TimeProvider _clock;
    private readonly FactsVersion _facts;

    public ResultSaver(
        AppDbContext database,
        FplScoreReader reader,
        FplApi fplApi,
        PitchSaver pitches,
        CorrectionFinder corrections,
        TimeProvider clock,
        FactsVersion facts)
    {
        _database = database;
        _reader = reader;
        _fplApi = fplApi;
        _pitches = pitches;
        _corrections = corrections;
        _clock = clock;
        _facts = facts;
    }

    // Every gameweek that FPL marked final, and what we have saved for it.
    public async Task<List<SavedGameweek>> GetStatusAsync(
        CancellationToken cancellationToken)
    {
        var season = await _reader.GetSeasonAsync(cancellationToken);
        var status = new List<SavedGameweek>();

        foreach (var gameweek in season.FinalGameweeks.Order())
        {
            status.Add(await GetStatusAsync(season.Season, gameweek, cancellationToken));
        }

        return status;
    }

    // Saves the scores of all finished gameweeks that are not complete yet. Gives
    // back who still has no score, because FPL did not give it.
    public async Task<IReadOnlySet<Guid>> CatchUpAsync(CancellationToken cancellationToken)
    {
        var season = await _reader.GetSeasonAsync(cancellationToken);
        var stillMissing = new HashSet<Guid>();

        foreach (var gameweek in season.FinalGameweeks.Order())
        {
            if ((await FindMissingAsync(season.Season, gameweek, cancellationToken)).Count == 0)
            {
                continue;
            }

            await SaveAsync(gameweek, cancellationToken);

            stillMissing.UnionWith(
                (await FindMissingAsync(season.Season, gameweek, cancellationToken)).Select(member => member.Id));
        }

        return stillMissing;
    }

    // After someone came back: in a month that is not finished yet, their saved
    // scores count from their first gameweek, and earlier ones do not. Finished
    // months stay as they are.
    public async Task CountInOpenMonthsAsync(
        SharksParticipant member, SeasonInfo season, CancellationToken cancellationToken)
    {
        var results = await _database.GameweekResults
            .Where(result => result.Season == season.Season && result.ParticipantId == member.Id)
            .ToListAsync(cancellationToken);

        foreach (var result in results)
        {
            if (await GetClosedAtAsync(season, result.Gameweek, cancellationToken) is null)
            {
                result.Month = member.HasJoinedBy(season.Season, result.Gameweek)
                    ? season.GetMonth(result.Gameweek)
                    : MonthRules.InNoMonth;
            }
        }
    }

    // When was the month of this gameweek finished? Null: not yet.
    private async Task<DateTimeOffset?> GetClosedAtAsync(
        SeasonInfo season, int gameweek, CancellationToken cancellationToken)
    {
        var last = season.Months
            .FirstOrDefault(month => gameweek >= month.FirstGameweek && gameweek <= month.LastGameweek)
            ?.LastGameweek;

        return await _database.GameweekResults
            .Where(result => result.Season == season.Season && result.Gameweek == last)
            .MinAsync(result => (DateTimeOffset?)result.SavedAt, cancellationToken);
    }

    // Saves whatever is missing. Scores and pitches that are already saved
    // never change, so it is safe to run this again. Gives null if the gameweek
    // is not final.
    public async Task<SavedGameweek?> SaveAsync(
        int gameweek,
        CancellationToken cancellationToken)
    {
        await WaitForTurnAsync(gameweek, cancellationToken);

        try
        {
            var season = await _reader.GetSeasonAsync(cancellationToken);

            if (!season.FinalGameweeks.Contains(gameweek))
            {
                return null;
            }

            var missing = await FindMissingAsync(season.Season, gameweek, cancellationToken);

            if (missing.Count > 0)
            {
                await UpdateNamesAsync(missing, cancellationToken);

                var results = await ReadResultsAsync(missing, gameweek, season, cancellationToken);

                await using var transaction = await SaveLock.BeginAsync(_database, gameweek, cancellationToken);

                // Another copy of the API can have saved some while we asked FPL.
                var stillMissing = (await FindMissingAsync(season.Season, gameweek, cancellationToken))
                    .Select(member => member.Id)
                    .ToHashSet();

                var toSave = results.Where(result => stillMissing.Contains(result.ParticipantId)).ToList();
                await SetMonthsAsync(toSave, gameweek, season, cancellationToken);
                _database.GameweekResults.AddRange(toSave);

                await _database.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                _facts.Changed();
            }

            // After the scores, because a pitch must match its saved score.
            await _pitches.SaveMissingAsync(season, gameweek, cancellationToken);
            _facts.Changed();

            return await GetStatusAsync(season.Season, gameweek, cancellationToken);
        }
        finally
        {
            OneAtATime.Release();
        }
    }

    // Only for an admin, after FPL corrected a finished gameweek. It replaces
    // the scores and the pitches of that gameweek, all of them or none.
    public async Task<SaveAgainResult> SaveAgainAsync(
        int gameweek,
        CancellationToken cancellationToken)
    {
        await WaitForTurnAsync(gameweek, cancellationToken);

        try
        {
            var season = await _reader.GetSeasonAsync(cancellationToken);

            if (!season.FinalGameweeks.Contains(gameweek))
            {
                return SaveAgainResult.NotFinal;
            }

            // Also whoever has a saved score but left the league since then.
            var people = (await FindPeopleAsync(season.Season, gameweek, cancellationToken))
                .Union(await _database.GameweekResults
                    .Where(result => result.Season == season.Season && result.Gameweek == gameweek)
                    .Select(result => result.Participant)
                    .ToListAsync(cancellationToken))
                .ToList();

            // What we remember from FPL is from before the correction.
            _fplApi.Forget(gameweek, season, people.Select(member => member.FplEntryId));

            var fresh = await ReadResultsAsync(people, gameweek, season, cancellationToken);
            fresh.ForEach(result => result.Participant = people.Single(member => member.Id == result.ParticipantId));

            var played = fresh.Where(result => result.Played).ToList();
            var (teams, players) = await _pitches.BuildAsync(season, gameweek, played, cancellationToken);

            if (fresh.Count != people.Count || teams.Count != played.Count)
            {
                return SaveAgainResult.Incomplete;
            }

            await using var transaction = await SaveLock.BeginAsync(_database, gameweek, cancellationToken);

            // A correction changes scores, but not who was in the month table.
            var oldMonths = await _database.GameweekResults
                .Where(result => result.Season == season.Season && result.Gameweek == gameweek)
                .ToDictionaryAsync(result => result.ParticipantId, result => result.Month, cancellationToken);
            await SetMonthsAsync(fresh, gameweek, season, cancellationToken);
            fresh.ForEach(result => result.Month = oldMonths.GetValueOrDefault(result.ParticipantId, result.Month));

            await _database.GameweekResults
                .Where(result => result.Season == season.Season && result.Gameweek == gameweek)
                .ExecuteDeleteAsync(cancellationToken);
            await _database.SavedTeams
                .Where(team => team.Season == season.Season && team.Gameweek == gameweek)
                .ExecuteDeleteAsync(cancellationToken);
            await _database.SavedPlayers
                .Where(player => player.Season == season.Season && player.Gameweek == gameweek)
                .ExecuteDeleteAsync(cancellationToken);

            _database.GameweekResults.AddRange(fresh);
            _database.SavedTeams.AddRange(teams);
            _database.SavedPlayers.AddRange(players);

            await _database.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            _corrections.Forget();
            _facts.Changed();

            return SaveAgainResult.Saved;
        }
        finally
        {
            OneAtATime.Release();
        }
    }

    private static async Task WaitForTurnAsync(int gameweek, CancellationToken cancellationToken)
    {
        if (!await OneAtATime.WaitAsync(LongestWait, cancellationToken))
        {
            throw new SaveBusyException(gameweek);
        }
    }

    private async Task<SavedGameweek> GetStatusAsync(
        string season, int gameweek, CancellationToken cancellationToken)
    {
        var people = await FindPeopleAsync(season, gameweek, cancellationToken);
        var missing = await FindMissingAsync(season, gameweek, cancellationToken);

        // Everybody with a score needs a pitch, except who had no team.
        var pitchesMissing = await _database.GameweekResults
            .CountAsync(result => result.Season == season
                && result.Gameweek == gameweek
                && result.Played
                && !_database.SavedTeams.Any(team => team.Season == season
                    && team.Gameweek == gameweek
                    && team.ParticipantId == result.ParticipantId),
                cancellationToken);

        return new SavedGameweek(
            gameweek, people.Count - missing.Count, missing.Count, pitchesMissing + missing.Count);
    }

    // Leaves out whoever FPL did not answer for. We never save a guess.
    private async Task<List<GameweekResult>> ReadResultsAsync(
        List<SharksParticipant> members,
        int gameweek,
        SeasonInfo season,
        CancellationToken cancellationToken)
    {
        var results = new ConcurrentBag<GameweekResult>();

        await Parallel.ForEachAsync(members, cancellationToken, async (member, _) =>
        {
            var week = await _reader.ReadAsync(
                member.FplEntryId, gameweek, season, needsCaptain: true);

            // Something is missing or not final, so leave this person
            // for the next try.
            if (week.Score.IsProvisional || (week.Played && week.CaptainName is null))
            {
                return;
            }

            results.Add(new GameweekResult
            {
                Season = season.Season,
                Gameweek = gameweek,
                ParticipantId = member.Id,
                Played = week.Played,
                FplPoints = week.Score.FplPoints!.Value,
                TransferCost = week.Score.TransferCost!.Value,
                TripleCaptainExtra = week.Score.TripleCaptainExtra!.Value,
                BenchBoostPoints = week.Score.BenchBoostPoints!.Value,
                SharksPoints = week.Score.SharksPoints!.Value,
                ChipUsed = week.Chip,
                CaptainName = week.CaptainName,
                SavedAt = _clock.GetUtcNow()
            });
        });

        return results.ToList();
    }

    // Writes in every new score in which month table it counts.
    private async Task SetMonthsAsync(
        List<GameweekResult> results, int gameweek, SeasonInfo season, CancellationToken cancellationToken)
    {
        var closedAt = await GetClosedAtAsync(season, gameweek, cancellationToken);
        var ids = results.Select(result => result.ParticipantId).ToList();

        // Read again, because an admin can have removed someone a moment ago.
        var members = await _database.SharksParticipants
            .AsNoTracking()
            .Where(member => ids.Contains(member.Id))
            .ToDictionaryAsync(member => member.Id, cancellationToken);

        foreach (var result in results)
        {
            result.Month = MonthRules.Counts(
                members[result.ParticipantId], season.Season, gameweek, closedAt)
                    ? season.GetMonth(gameweek)
                    : MonthRules.InNoMonth;
        }
    }

    // Who should have a result for this gameweek?
    private async Task<List<SharksParticipant>> FindPeopleAsync(
        string season,
        int gameweek,
        CancellationToken cancellationToken)
    {
        var entrantIds = await _database.GameweekEntries
            .Where(entry => entry.Season == season
                && entry.Gameweek == gameweek
                && entry.RemovedAt == null)
            .Select(entry => entry.ParticipantId)
            .ToHashSetAsync(cancellationToken);

        // Approved members, plus anyone who was in that week and has left.
        var people = await _database.SharksParticipants
            .Where(member => member.Status == ParticipantStatus.Approved
                || entrantIds.Contains(member.Id))
            .ToListAsync(cancellationToken);

        return people
            .Where(member => member.HasJoinedBy(season, gameweek)
                || entrantIds.Contains(member.Id))
            .ToList();
    }

    // And who of them does not have one yet?
    private async Task<List<SharksParticipant>> FindMissingAsync(
        string season,
        int gameweek,
        CancellationToken cancellationToken)
    {
        var savedIds = await _database.GameweekResults
            .Where(result => result.Season == season && result.Gameweek == gameweek)
            .Select(result => result.ParticipantId)
            .ToHashSetAsync(cancellationToken);

        return (await FindPeopleAsync(season, gameweek, cancellationToken))
            .Where(member => !savedIds.Contains(member.Id))
            .ToList();
    }

    // People sometimes rename their team, so copy the newest names.
    private async Task UpdateNamesAsync(
        List<SharksParticipant> members,
        CancellationToken cancellationToken)
    {
        var league = (await _fplApi.GetLeagueAsync(cancellationToken))
            .ToDictionary(entry => entry.EntryId);

        foreach (var member in members)
        {
            if (league.TryGetValue(member.FplEntryId, out var entry))
            {
                member.Name = entry.PlayerName;
                member.TeamName = entry.EntryName;
            }
        }
    }
}

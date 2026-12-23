using Microsoft.EntityFrameworkCore;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Members;

public record EntryPerson(
    Guid Id,
    int EntryId,
    string ManagerName,
    string TeamName,
    bool IsIn);

public record EntryList(
    int GameweekId,
    DateTimeOffset Deadline,
    bool IsAfterDeadline,
    DateTimeOffset? LastChangedAt,
    DateTimeOffset? LastLateChangeAt,
    IReadOnlyList<EntryPerson> People);

public enum SaveEntriesResult
{
    Saved,
    NeedsConfirmation,
    UnknownPerson
}

// Who is in for each gameweek. Only admins can use this.
public class EntryService
{
    private readonly AppDbContext _database;
    private readonly FplScoreReader _reader;
    private readonly TimeProvider _clock;

    public EntryService(
        AppDbContext database,
        FplScoreReader reader,
        TimeProvider clock)
    {
        _database = database;
        _reader = reader;
        _clock = clock;
    }

    public async Task<EntryList> GetAsync(
        int gameweek,
        CancellationToken cancellationToken)
    {
        var season = await _reader.GetSeasonAsync(cancellationToken);
        var rows = await GetRowsAsync(season.Season, gameweek, cancellationToken);
        var people = await GetPeopleAsync(season.Season, gameweek, rows, cancellationToken);

        var idsIn = rows
            .Where(row => row.RemovedAt is null)
            .Select(row => row.ParticipantId)
            .ToHashSet();

        return new EntryList(
            gameweek,
            season.Deadlines[gameweek],
            _clock.GetUtcNow() >= season.Deadlines[gameweek],
            rows.Max(row => (DateTimeOffset?)(row.RemovedAt ?? row.MarkedAt)),
            rows.Max(row => row.ChangedLateAt),
            people
                .Select(person => new EntryPerson(
                    person.Id,
                    person.FplEntryId,
                    person.Name,
                    person.TeamName,
                    idsIn.Contains(person.Id)))
                .ToList());
    }

    // idsIn is the full list of who should be in after saving.
    public async Task<SaveEntriesResult> SaveAsync(
        int gameweek,
        IReadOnlySet<Guid> idsIn,
        bool confirmLateChange,
        CancellationToken cancellationToken)
    {
        var season = await _reader.GetSeasonAsync(cancellationToken);
        var rows = await GetRowsAsync(season.Season, gameweek, cancellationToken);
        var people = await GetPeopleAsync(season.Season, gameweek, rows, cancellationToken);

        if (!idsIn.IsSubsetOf(people.Select(person => person.Id)))
        {
            return SaveEntriesResult.UnknownPerson;
        }

        // Only touch the people whose tick really changed.
        var toRemove = rows
            .Where(row => row.RemovedAt is null && !idsIn.Contains(row.ParticipantId))
            .ToList();

        var alreadyIn = rows
            .Where(row => row.RemovedAt is null)
            .Select(row => row.ParticipantId);

        var toAdd = idsIn.Except(alreadyIn).ToList();

        if (toRemove.Count == 0 && toAdd.Count == 0)
        {
            return SaveEntriesResult.Saved;
        }

        var now = _clock.GetUtcNow();
        var isLate = now >= season.Deadlines[gameweek];

        if (isLate && !confirmLateChange)
        {
            return SaveEntriesResult.NeedsConfirmation;
        }

        foreach (var row in toRemove)
        {
            row.RemovedAt = now;
            row.ChangedLateAt = isLate ? now : row.ChangedLateAt;
        }

        foreach (var id in toAdd)
        {
            // If they were in before and taken out, use the same row again.
            var row = rows.FirstOrDefault(row => row.ParticipantId == id);

            if (row is null)
            {
                row = new GameweekEntry
                {
                    Season = season.Season,
                    Gameweek = gameweek,
                    ParticipantId = id
                };

                _database.GameweekEntries.Add(row);
            }

            row.MarkedAt = now;
            row.RemovedAt = null;
            row.ChangedLateAt = isLate ? now : row.ChangedLateAt;
        }

        await _database.SaveChangesAsync(cancellationToken);

        return SaveEntriesResult.Saved;
    }

    private Task<List<GameweekEntry>> GetRowsAsync(
        string season,
        int gameweek,
        CancellationToken cancellationToken) =>
        _database.GameweekEntries
            .Where(row => row.Season == season && row.Gameweek == gameweek)
            .ToListAsync(cancellationToken);

    // Approved members who had joined by this gameweek,
    // plus anyone who is already in and has left since.
    private async Task<List<SharksParticipant>> GetPeopleAsync(
        string season,
        int gameweek,
        List<GameweekEntry> rows,
        CancellationToken cancellationToken)
    {
        var idsIn = rows
            .Where(row => row.RemovedAt is null)
            .Select(row => row.ParticipantId)
            .ToList();

        var people = await _database.SharksParticipants
            .AsNoTracking()
            .Where(person => person.Status == ParticipantStatus.Approved
                || idsIn.Contains(person.Id))
            .OrderBy(person => person.Name)
            .ToListAsync(cancellationToken);

        return people
            .Where(person => person.HasJoinedBy(season, gameweek)
                || idsIn.Contains(person.Id))
            .ToList();
    }
}

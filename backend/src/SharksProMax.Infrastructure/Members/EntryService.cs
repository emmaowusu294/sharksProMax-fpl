using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Persistence;
using SharksProMax.Infrastructure.Results;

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

// One team that is in, for everybody to see.
public record TeamIn(int EntryId, string TeamName, string ManagerName);

// Who is in for the gameweek that comes next. GameweekId is null after the last
// gameweek of the season.
public record NextEntries(
    int? GameweekId,
    DateTimeOffset? Deadline,

    // The last time an admin changed any gameweek of this season. When it is
    // different, the website knows that there is something new to load.
    DateTimeOffset? ChangedAt,
    IReadOnlyList<TeamIn> Teams);

public enum SaveEntriesResult
{
    Saved,
    NeedsConfirmation,
    UnknownPerson
}

// Who is in for each gameweek. Only admins can change this.
public class EntryService
{
    public const string NextKey = "next-entries";

    // Every open Home page asks for this once a minute. They share one answer,
    // so the database does not have to work for each of them.
    private static readonly TimeSpan KeepNextFor = TimeSpan.FromSeconds(10);

    private readonly AppDbContext _database;
    private readonly FplScoreReader _reader;
    private readonly MemberNames _names;
    private readonly IMemoryCache _cache;
    private readonly TimeProvider _clock;
    private readonly FactsVersion _facts;

    public EntryService(
        AppDbContext database,
        FplScoreReader reader,
        MemberNames names,
        IMemoryCache cache,
        TimeProvider clock,
        FactsVersion facts)
    {
        _database = database;
        _reader = reader;
        _names = names;
        _cache = cache;
        _clock = clock;
        _facts = facts;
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

    // Who is in for the next gameweek. Everybody may see this, so it only says
    // who is in: not who is missing, and not who was marked first.
    public async Task<NextEntries> GetNextAsync(CancellationToken cancellationToken)
    {
        if (_cache.TryGetValue(NextKey, out NextEntries? kept) && kept is not null)
        {
            return kept;
        }

        var season = await _reader.GetSeasonAsync(cancellationToken);

        // The one after the newest. After a deadline FPL needs a while to move
        // on, and until then this stays the gameweek that just closed.
        var next = season.LatestGameweek + 1;
        var hasNext = season.Deadlines.TryGetValue(next, out var deadline);

        var rows = await _database.GameweekEntries
            .AsNoTracking()
            .Include(row => row.Participant)
            .Where(row => row.Season == season.Season
                && row.Gameweek == next
                && row.RemovedAt == null)
            .ToListAsync(cancellationToken);

        var changedAt = await _database.GameweekEntries
            .Where(row => row.Season == season.Season)
            .MaxAsync(row => (DateTimeOffset?)(row.RemovedAt ?? row.MarkedAt), cancellationToken);

        var members = rows.Select(row => row.Participant).ToList();
        await _names.UseNewestAsync(members, cancellationToken);

        var answer = new NextEntries(
            hasNext ? next : null,
            hasNext ? deadline : null,
            changedAt,
            members
                .OrderBy(member => member.TeamName)
                .ThenBy(member => member.FplEntryId)
                .Select(member => new TeamIn(member.FplEntryId, member.TeamName, member.Name))
                .ToList());

        return _cache.Set(NextKey, answer, KeepNextFor);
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

        // The next visitor gets the new list at once.
        _facts.Changed();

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
            .ToListAsync(cancellationToken);

        await _names.UseNewestAsync(people, cancellationToken);

        return people
            .Where(person => person.HasJoinedBy(season, gameweek)
                || idsIn.Contains(person.Id))
            .OrderBy(person => person.Name)
            .ToList();
    }
}

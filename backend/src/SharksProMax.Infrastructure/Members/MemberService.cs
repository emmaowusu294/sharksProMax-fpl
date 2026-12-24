using Microsoft.EntityFrameworkCore;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Members;

public enum JoinResult
{
    Requested,
    AlreadyWaiting,
    AlreadyMember,
    NotInLeague
}

// One row on the admin members page.
public record AdminMember(
    Guid Id,
    int EntryId,
    string ManagerName,
    string TeamName,
    string Status,
    int? JoinedGameweek,
    DateTimeOffset CreatedAt,
    DateTimeOffset? RequestedAt,
    DateTimeOffset? ApprovedAt,
    DateTimeOffset? RemovedAt);

// Asking to join, approving and removing.
public class MemberService
{
    private readonly AppDbContext _database;
    private readonly FplApi _fplApi;
    private readonly FplScoreReader _reader;
    private readonly MemberNames _names;
    private readonly TimeProvider _clock;

    public MemberService(
        AppDbContext database,
        FplApi fplApi,
        FplScoreReader reader,
        MemberNames names,
        TimeProvider clock)
    {
        _database = database;
        _fplApi = fplApi;
        _reader = reader;
        _names = names;
        _clock = clock;
    }

    public async Task<JoinResult> RequestToJoinAsync(
        int entryId,
        CancellationToken cancellationToken)
    {
        // The names come from FPL, never from the visitor,
        // so nobody can type something rude or false.
        var team = (await _fplApi.GetLeagueAsync(cancellationToken))
            .FirstOrDefault(entry => entry.EntryId == entryId);

        if (team is null)
        {
            return JoinResult.NotInLeague;
        }

        var member = await _database.SharksParticipants
            .FirstOrDefaultAsync(person => person.FplEntryId == entryId, cancellationToken);

        if (member?.Status == ParticipantStatus.Approved)
        {
            return JoinResult.AlreadyMember;
        }

        if (member?.Status == ParticipantStatus.Pending && member.RequestedAt is not null)
        {
            return JoinResult.AlreadyWaiting;
        }

        var now = _clock.GetUtcNow();

        if (member is null)
        {
            member = new SharksParticipant { FplEntryId = entryId, CreatedAt = now };
            _database.SharksParticipants.Add(member);
        }

        member.Name = team.PlayerName;
        member.TeamName = team.EntryName;
        member.Status = ParticipantStatus.Pending;
        member.RequestedAt = now;

        try
        {
            await _database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException) when (_database.Entry(member).State == EntityState.Added)
        {
            // They tapped twice, and the other tap was saved first.
            return JoinResult.AlreadyWaiting;
        }

        return JoinResult.Requested;
    }

    public async Task<List<AdminMember>> GetAllAsync(CancellationToken cancellationToken)
    {
        var members = await _database.SharksParticipants
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        await _names.UseNewestAsync(members, cancellationToken);

        return members
            .OrderBy(member => member.Name)
            .Select(member => new AdminMember(
                member.Id,
                member.FplEntryId,
                member.Name,
                member.TeamName,
                member.Status,
                member.JoinedGameweek,
                member.CreatedAt,
                member.RequestedAt,
                member.ApprovedAt,
                member.RemovedAt))
            .ToList();
    }

    // Gives false if the member does not exist.
    //
    // startFresh only matters for someone who was a member before:
    // false (Restore) keeps their first gameweek and all their old scores,
    // true (Start fresh) counts them from the next deadline.
    public async Task<bool> ApproveAsync(
        Guid id,
        bool startFresh,
        CancellationToken cancellationToken)
    {
        var member = await _database.SharksParticipants.FindAsync([id], cancellationToken);

        if (member is null)
        {
            return false;
        }

        if (member.Status == ParticipantStatus.Approved)
        {
            return true;
        }

        // A new member always starts at the next deadline.
        if (startFresh || member.JoinedGameweek is null)
        {
            var season = await _reader.GetSeasonAsync(cancellationToken);

            member.JoinedSeason = season.Season;
            member.JoinedGameweek = season.NextGameweek ?? season.LatestGameweek;
        }

        member.Status = ParticipantStatus.Approved;
        member.ApprovedAt = _clock.GetUtcNow();
        member.RemovedAt = null;

        await _database.SaveChangesAsync(cancellationToken);

        return true;
    }

    // Removing hides someone. Nothing is deleted, so old winners stay.
    public async Task<bool> RemoveAsync(Guid id, CancellationToken cancellationToken)
    {
        var member = await _database.SharksParticipants.FindAsync([id], cancellationToken);

        if (member is null)
        {
            return false;
        }

        var now = _clock.GetUtcNow();
        var season = await _reader.GetSeasonAsync(cancellationToken);

        // Take them out of gameweeks that have not started yet.
        var entries = await _database.GameweekEntries
            .Where(entry => entry.ParticipantId == id
                && entry.Season == season.Season
                && entry.RemovedAt == null)
            .ToListAsync(cancellationToken);

        foreach (var entry in entries.Where(entry => season.Deadlines[entry.Gameweek] > now))
        {
            entry.RemovedAt = now;
        }

        member.Status = ParticipantStatus.Removed;
        member.RemovedAt = now;

        await _database.SaveChangesAsync(cancellationToken);

        return true;
    }
}

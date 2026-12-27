using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Notifications;
using SharksProMax.Infrastructure.Persistence;
using SharksProMax.Infrastructure.Results;

namespace SharksProMax.Infrastructure.Members;

public enum JoinResult
{
    Requested,
    AlreadyWaiting,
    AlreadyMember,
    NotInLeague
}

public enum RemoveResult
{
    Removed,
    NotFound,

    // A finished gameweek is not saved yet, and FPL has a problem.
    SaveFirst
}

public enum RefuseResult
{
    Refused,
    NotFound,
    NotWaiting
}

// One row on the admin members page.
public record AdminMember(
    Guid Id,
    int EntryId,
    string ManagerName,
    string TeamName,
    string Status,
    int? JoinedGameweek,

    // The first gameweek that counts in this season. 1 for someone who joined in
    // an earlier season.
    int? CountsFrom,

    // Their weeks before CountsFrom stay 0, because an admin started them fresh.
    bool StartedFresh,
    DateTimeOffset CreatedAt,
    DateTimeOffset? RequestedAt,
    DateTimeOffset? ApprovedAt,
    DateTimeOffset? RemovedAt,

    // A member who is not in our league on FPL any more. Never true when we are
    // not sure.
    bool HasLeftFplLeague);

// Asking to join, approving, refusing and removing.
public class MemberService
{
    // The website gives up on a long wait, so we answer before that. What is
    // left is done by the automatic save.
    private static readonly TimeSpan LongestWait = TimeSpan.FromSeconds(12);

    private readonly AppDbContext _database;
    private readonly FplApi _fplApi;
    private readonly FplScoreReader _reader;
    private readonly MemberNames _names;
    private readonly TimeProvider _clock;
    private readonly LeagueCheck _league;
    private readonly ResultSaver _saver;
    private readonly SaveReminder _reminder;
    private readonly FactsVersion _facts;
    private readonly PushNews _news;
    private readonly ILogger<MemberService> _logger;

    public MemberService(
        AppDbContext database,
        FplApi fplApi,
        FplScoreReader reader,
        MemberNames names,
        TimeProvider clock,
        LeagueCheck league,
        ResultSaver saver,
        SaveReminder reminder,
        FactsVersion facts,
        PushNews news,
        ILogger<MemberService> logger)
    {
        _database = database;
        _fplApi = fplApi;
        _reader = reader;
        _names = names;
        _clock = clock;
        _league = league;
        _saver = saver;
        _reminder = reminder;
        _facts = facts;
        _news = news;
        _logger = logger;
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

        _news.Ring();

        return JoinResult.Requested;
    }

    public async Task<List<AdminMember>> GetAllAsync(CancellationToken cancellationToken)
    {
        var members = await _database.SharksParticipants
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        await _names.UseNewestAsync(members, cancellationToken);

        var left = await _league.FindLeftAsync(
            members
                .Where(member => member.Status == ParticipantStatus.Approved)
                .Select(member => member.FplEntryId),
            cancellationToken);

        var season = await FindSeasonAsync(members, cancellationToken);

        // Only someone who was a member before has a saved score from before the
        // first gameweek that counts for them.
        var fresh = await _database.GameweekResults
            .Where(result => result.Season == season
                && result.Season == result.Participant.JoinedSeason
                && result.Gameweek < result.Participant.JoinedGameweek)
            .Select(result => result.ParticipantId)
            .Distinct()
            .ToHashSetAsync(cancellationToken);

        return members
            .OrderBy(member => member.Name)
            .Select(member => new AdminMember(
                member.Id,
                member.FplEntryId,
                member.Name,
                member.TeamName,
                member.Status,
                member.JoinedGameweek,
                member.HasJoinedBy(season, 1) ? 1 : member.JoinedGameweek,
                fresh.Contains(member.Id),
                member.CreatedAt,
                member.RequestedAt,
                member.ApprovedAt,
                member.RemovedAt,
                left.Contains(member.FplEntryId)))
            .ToList();
    }

    // The season now. When FPL is down, the newest one that we know.
    private async Task<string> FindSeasonAsync(
        List<SharksParticipant> members, CancellationToken cancellationToken)
    {
        try
        {
            return (await _reader.GetSeasonAsync(cancellationToken)).Season;
        }
        catch (FplUnavailableException)
        {
            var saved = await _database.GameweekResults
                .MaxAsync(result => (string?)result.Season, cancellationToken);

            return members.Select(member => member.JoinedSeason).Append(saved).Max(StringComparer.Ordinal) ?? "";
        }
    }

    // Gives false if the member does not exist.
    //
    // startFresh only matters for someone who was a member before:
    // false (Restore) keeps their first gameweek, and every score from then on.
    // The weeks they were away count too. A start that was fresh stays fresh.
    // true (Start fresh) counts them from the next deadline.
    // Finished months never change. See MonthRules.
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

        var season = await _reader.GetSeasonAsync(cancellationToken);
        var wasMember = member.JoinedGameweek is not null;

        // First what is finished, while they are still away. Otherwise they
        // could get into a month that was already over.
        if (wasMember)
        {
            await CatchUpAsync(cancellationToken);
        }

        // A new member always starts at the next deadline.
        if (startFresh || !wasMember)
        {
            member.JoinedSeason = season.Season;
            member.JoinedGameweek = season.NextGameweek ?? season.LatestGameweek;
        }

        member.Status = ParticipantStatus.Approved;
        member.ApprovedAt = _clock.GetUtcNow();
        member.RemovedAt = null;

        if (wasMember)
        {
            await _saver.CountInOpenMonthsAsync(member, season, cancellationToken);
        }

        await _database.SaveChangesAsync(cancellationToken);
        _facts.Changed();

        // The scores of the weeks they were away. If it takes too long or FPL
        // has a problem, the tables ask FPL until we have saved them.
        if (wasMember && !startFresh && await CatchUpAsync(cancellationToken) is not { Count: 0 })
        {
            _reminder.Ask();
        }

        return true;
    }

    // Says no to someone who asked to join. They can ask again later.
    public async Task<RefuseResult> RefuseAsync(Guid id, CancellationToken cancellationToken)
    {
        var member = await _database.SharksParticipants.FindAsync([id], cancellationToken);

        if (member is null)
        {
            return RefuseResult.NotFound;
        }

        if (member.Status != ParticipantStatus.Pending)
        {
            return RefuseResult.NotWaiting;
        }

        if (member.JoinedGameweek is null)
        {
            // Never a member, so there is nothing to keep.
            _database.SharksParticipants.Remove(member);
        }
        else
        {
            // A member from before goes back to where they were.
            member.Status = ParticipantStatus.Removed;
            member.RemovedAt ??= _clock.GetUtcNow();
        }

        await _database.SaveChangesAsync(cancellationToken);
        _facts.Changed();

        return RefuseResult.Refused;
    }

    // Saves finished gameweeks that are not saved yet. Gives back who still has
    // no score, or null when FPL has a problem or it takes too long.
    private async Task<IReadOnlySet<Guid>?> CatchUpAsync(CancellationToken cancellationToken)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(LongestWait);

        try
        {
            return await _saver.CatchUpAsync(limit.Token);
        }
        catch (Exception problem) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogWarning(problem, "Could not save the finished gameweeks now");

            // What could not be saved must not be tried again with the next change.
            foreach (var entry in _database.ChangeTracker.Entries<GameweekResult>()
                .Where(entry => entry.State == EntityState.Added).ToList())
            {
                entry.State = EntityState.Detached;
            }

            return null;
        }
    }

    // Removing hides someone. Nothing is deleted, so the past stays as it was.
    public async Task<RemoveResult> RemoveAsync(Guid id, CancellationToken cancellationToken)
    {
        var member = await _database.SharksParticipants.FindAsync([id], cancellationToken);

        if (member is null)
        {
            return RemoveResult.NotFound;
        }

        // First save what is finished, while they are still a member. Otherwise
        // a month that is just over would lose them. If only their own score is
        // missing, FPL does not have it, and waiting would not help.
        if (member.Status == ParticipantStatus.Approved
            && (await CatchUpAsync(cancellationToken) is not { } missing || missing.Any(other => other != id)))
        {
            return RemoveResult.SaveFirst;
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
        _facts.Changed();

        return RemoveResult.Removed;
    }
}

using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SharksProMax.Domain.Entities;
using SharksProMax.Infrastructure.Fpl;
using SharksProMax.Infrastructure.Live;
using SharksProMax.Infrastructure.Notifications;
using SharksProMax.Infrastructure.Persistence;

namespace SharksProMax.Infrastructure.Results;

// A short text that is different after every change of the members, the entries
// or the saved scores. The website keeps its stories and tables under this text,
// so after a change it never uses an old one again.
public class FactsVersion
{
    private const string Key = "facts-version";
    private static readonly TimeSpan OneMinute = TimeSpan.FromMinutes(1);

    private readonly IServiceScopeFactory _scopes;
    private readonly FplCache _cache;
    private readonly LastLiveAnswer _last;
    private readonly PushNews _news;
    private int _changes;

    public FactsVersion(IServiceScopeFactory scopes, FplCache cache, LastLiveAnswer last, PushNews news)
    {
        _scopes = scopes;
        _cache = cache;
        _last = last;
        _news = news;
    }

    // Call this after saving a change. It also forgets what the API itself
    // remembers about the members.
    public void Changed()
    {
        var number = Interlocked.Increment(ref _changes);

        _cache.Forget($"{Key}-{number - 1}");
        _cache.Forget(Members.EntryService.NextKey);
        _cache.Forget(Stories.SeasonMemory.VersionKey);
        _last.Forget();
        _news.Ring();
    }

    // Kept for a minute, so visitors do not wake up the database.
    public async Task<string> GetAsync()
    {
        // The number makes a change visible at once. The rest also works after
        // a restart, or when somebody else changed the database.
        var number = Volatile.Read(ref _changes);

        return await _cache.GetAsync(
            $"{Key}-{number}", async () => $"{number}-{await ReadAsync()}", _ => OneMinute);
    }

    private async Task<string> ReadAsync()
    {
        using var scope = _scopes.CreateScope();
        var database = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        // Somebody who only asked to join is not in any table yet.
        var members = await database.SharksParticipants
            .AsNoTracking()
            .Where(member => member.JoinedGameweek != null)
            .OrderBy(member => member.FplEntryId)
            .Select(member => new
            {
                member.FplEntryId,
                IsMember = member.Status == ParticipantStatus.Approved,
                member.JoinedSeason,
                member.JoinedGameweek
            })
            .ToListAsync();

        var entries = await database.GameweekEntries
            .GroupBy(_ => 1)
            .Select(all => new
            {
                Count = all.Count(entry => entry.RemovedAt == null),
                At = all.Max(entry => entry.RemovedAt ?? entry.MarkedAt)
            })
            .FirstOrDefaultAsync();

        var results = await database.GameweekResults
            .GroupBy(_ => 1)
            .Select(all => new { Count = all.Count(), At = all.Max(result => result.SavedAt) })
            .FirstOrDefaultAsync();

        var teams = await database.SavedTeams
            .GroupBy(_ => 1)
            .Select(all => new { Count = all.Count(), At = all.Max(team => team.SavedAt) })
            .FirstOrDefaultAsync();

        var text = $"{string.Join(";", members)}|{entries}|{results}|{teams}";

        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text)))[..12];
    }
}

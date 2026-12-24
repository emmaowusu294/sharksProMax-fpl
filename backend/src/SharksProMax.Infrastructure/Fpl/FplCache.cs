using System.Collections.Concurrent;
using Microsoft.Extensions.Caching.Memory;

namespace SharksProMax.Infrastructure.Fpl;

// Remembers FPL answers for a while, so we do not ask for them again and again.
// If many visitors ask for the same thing at once, only one FPL call is made
// and everyone waits for that same answer.
public class FplCache
{
    private readonly IMemoryCache _cache;

    // The fetches that are running right now, by name.
    private readonly ConcurrentDictionary<string, Lazy<Task<object>>> _running = new();

    public FplCache(IMemoryCache cache)
    {
        _cache = cache;
    }

    public void Forget(string key) => _cache.Remove(key);

    // key:     the name we save the answer under
    // fetch:   how to get the answer when we do not have it
    // keepFor: how long to keep that answer
    public async Task<T> GetAsync<T>(
        string key,
        Func<Task<T>> fetch,
        Func<T, TimeSpan> keepFor,
        CancellationToken cancellationToken = default)
        where T : class
    {
        if (_cache.TryGetValue(key, out T? saved) && saved is not null)
        {
            return saved;
        }

        // Lazy makes sure the fetch starts once, even if two visitors
        // reach this line at the same moment.
        var job = _running.GetOrAdd(
            key,
            _ => new Lazy<Task<object>>(
                () => FetchAndSaveAsync(key, fetch, keepFor)));

        // If this visitor closes the page we stop waiting,
        // but the fetch carries on for the others.
        return (T)await job.Value.WaitAsync(cancellationToken);
    }

    private async Task<object> FetchAndSaveAsync<T>(
        string key,
        Func<Task<T>> fetch,
        Func<T, TimeSpan> keepFor)
        where T : class
    {
        try
        {
            // Another fetch may have finished just before this one started.
            if (_cache.TryGetValue(key, out T? saved) && saved is not null)
            {
                return saved;
            }

            var answer = await fetch();

            _cache.Set(key, answer, keepFor(answer));

            return answer;
        }
        finally
        {
            // Remove it so the next visitor can try again if this one failed.
            _running.TryRemove(key, out _);
        }
    }
}

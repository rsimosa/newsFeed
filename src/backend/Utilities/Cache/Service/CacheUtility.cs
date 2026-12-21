using System.Collections.Concurrent;

namespace NewsFeed.Utilities;

/// <summary>
/// The in-memory <see cref="ICacheUtility"/>. An old value stays for one hour after it is stale, so that a caller can use it when a fetch fails.
/// </summary>
/// <param name="time">The clock.</param>
/// <param name="maxEntries">The most entries to keep. When the cache is full, the entry closest to its end is removed.</param>
/// <param name="log">The log. A full cache writes a warning to it, at most once a minute.</param>
public sealed class CacheUtility(TimeProvider time, int maxEntries, ILog<CacheUtility> log) : ICacheUtility
{
    private static readonly TimeSpan KeepStale = TimeSpan.FromHours(1);
    private static readonly TimeSpan SweepEvery = TimeSpan.FromMinutes(1);
    private static readonly TimeSpan WarnEvery = TimeSpan.FromMinutes(1);

    private readonly ConcurrentDictionary<string, Entry> entries = new();
    private readonly ConcurrentDictionary<string, Lazy<Task>> loads = new();
    private long lastSweepTicks = time.GetUtcNow().UtcTicks;
    private long lastWarningTicks;
    private int removedSinceWarning;

    /// <summary>
    /// The number of kept entries, stale entries included.
    /// </summary>
    public int Count => entries.Count;

    internal CacheResult<T>? GetResult<T>(string key)
    {
        if (!entries.TryGetValue(key, out var entry))
        {
            return null;
        }

        var age = time.GetUtcNow() - entry.StoredAt;
        if (age > entry.FreshFor + KeepStale)
        {
            return null;
        }

        return new CacheResult<T>((T)entry.Value!, age >= entry.FreshFor, entry.StoredAt);
    }

    /// <inheritdoc />
    public async Task<CacheResult<T>> GetOrUpdateAsync<T>(UpdateCacheCriteria<T> criteria)
    {
        var kept = GetResult<T>(criteria.Key);
        if (kept is { IsStale: false })
        {
            log.Information("{Key}: cache hit.", criteria.Key);
            return kept;
        }

        try
        {
            var load = loads.GetOrAdd(criteria.Key, _ => new Lazy<Task>(() => LoadAsync(criteria)));
            return await ((Task<CacheResult<T>>)load.Value).WaitAsync(criteria.Cancellation);
        }
        catch (Exception exception) when (kept is not null && !criteria.Cancellation.IsCancellationRequested)
        {
            log.Warning(exception, "{Key}: the fetch failed. Serving the kept value, {Age} old.", criteria.Key, time.GetUtcNow() - kept.StoredAt);
            return kept;
        }
    }

    /// <inheritdoc />
    public void Remove(RemoveCacheCriteria criteria)
    {
        entries.TryRemove(criteria.Key, out _);
    }

    private async Task<CacheResult<T>> LoadAsync<T>(UpdateCacheCriteria<T> criteria)
    {
        try
        {
            var kept = GetResult<T>(criteria.Key);
            if (kept is { IsStale: false })
            {
                return kept;
            }

            var value = await criteria.Fetch(CancellationToken.None);
            var storedAt = Store(criteria.Key, value, criteria.FreshFor);
            return new CacheResult<T>(value, false, storedAt);
        }
        finally
        {
            loads.TryRemove(criteria.Key, out _);
        }
    }

    private DateTimeOffset Store<T>(string key, T value, TimeSpan freshFor)
    {
        var now = time.GetUtcNow();
        entries[key] = new Entry(value, now, freshFor);
        var evicted = 0;
        while (entries.Count > maxEntries)
        {
            entries.TryRemove(entries.MinBy(pair => pair.Value.StoredAt + pair.Value.FreshFor).Key, out _);
            evicted++;
        }

        if (evicted > 0)
        {
            WarnFull(evicted, now);
        }

        var lastSweep = Interlocked.Read(ref lastSweepTicks);
        if (now.UtcTicks - lastSweep >= SweepEvery.Ticks && Interlocked.CompareExchange(ref lastSweepTicks, now.UtcTicks, lastSweep) == lastSweep)
        {
            foreach (var pair in entries.Where(pair => now - pair.Value.StoredAt > pair.Value.FreshFor + KeepStale))
            {
                entries.TryRemove(pair.Key, out _);
            }
        }

        return now;
    }

    private void WarnFull(int evicted, DateTimeOffset now)
    {
        Interlocked.Add(ref removedSinceWarning, evicted);
        var lastWarning = Interlocked.Read(ref lastWarningTicks);
        if (now.UtcTicks - lastWarning >= WarnEvery.Ticks && Interlocked.CompareExchange(ref lastWarningTicks, now.UtcTicks, lastWarning) == lastWarning)
        {
            log.Warning("The cache is full ({Max} entries): {Removed} entries that expire first were removed.", maxEntries, Interlocked.Exchange(ref removedSinceWarning, 0));
        }
    }

    private sealed record Entry(object? Value, DateTimeOffset StoredAt, TimeSpan FreshFor);
}

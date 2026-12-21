namespace NewsFeed.Utilities;

/// <summary>
/// Keeps the results of slow calls in memory. It gives a result with a flag that says if the result is stale, and it makes one call for each key at a time.
/// </summary>
public interface ICacheUtility
{
    /// <summary>
    /// Gets the kept result when it is fresh. Otherwise it fetches new data and keeps it (callers for one key share one fetch). When the fetch fails and an old result is kept, it gives the old result with IsStale true. When nothing is kept, or the caller canceled, the error is thrown.
    /// </summary>
    /// <typeparam name="T">The type of the value.</typeparam>
    /// <param name="criteria">The key, the fetch, and the time in which the new data is fresh.</param>
    /// <returns>The fresh result, the new result, or the old result with IsStale true.</returns>
    Task<CacheResult<T>> GetOrUpdateAsync<T>(UpdateCacheCriteria<T> criteria);

    /// <summary>
    /// Removes the result of a key.
    /// </summary>
    /// <param name="criteria">The key to remove.</param>
    void Remove(RemoveCacheCriteria criteria);
}

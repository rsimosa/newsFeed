using Microsoft.Extensions.Time.Testing;
using NewsFeed.Common;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the time that each kind of cache entry stays fresh.
/// </summary>
public class StoriesAccessorExpirationTests
{
    /// <summary>
    /// Each entry is fresh one second before its time and stale at its time.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task EachEntryGoesStaleAtItsFreshTime()
    {
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[1,2]"));
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, maxEntries: 10_000, host.CacheLog);
        var accessor = host.CreateAccessor(time, cache);
        var expected = new Dictionary<string, TimeSpan>
        {
            ["feed:Top"] = new StoriesOptions().FreshFor,
            ["item:1"] = TimeSpan.FromMinutes(15),
        };

        await accessor.GetSnapshotAsync(FeedKind.Top);

        foreach (var group in expected.GroupBy(pair => pair.Value).OrderBy(group => group.Key))
        {
            var stored = cache.GetResult<object>(group.First().Key)!.StoredAt;
            time.SetUtcNow(stored + group.Key - TimeSpan.FromSeconds(1));
            foreach (var (key, _) in group)
            {
                Assert.False(cache.GetResult<object>(key)!.IsStale, key + " before");
            }

            time.SetUtcNow(stored + group.Key);
            foreach (var (key, _) in group)
            {
                Assert.True(cache.GetResult<object>(key)!.IsStale, key + " at");
            }
        }
    }
}

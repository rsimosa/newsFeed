using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;

namespace NewsFeed.Utilities.Tests;

/// <summary>
/// Tests for the in-memory result cache.
/// </summary>
public class CacheUtilityTests
{
    private static readonly TimeSpan FreshFor = TimeSpan.FromSeconds(60);

    /// <summary>
    /// A key with no kept value gives no result.
    /// </summary>
    [Fact]
    public void UnknownKeyGivesNoResult()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());

        Assert.Null(cache.GetResult<int>("a"));
    }

    /// <summary>
    /// A value is fresh until its fresh time ends, and stale from that moment.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ValueGoesStaleAtTheEndOfTheFreshTime()
    {
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, maxEntries: 10_000, log: new ListLog());
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(7),
            FreshFor = FreshFor,
        });
        var storedAt = time.GetUtcNow();

        time.Advance(FreshFor - TimeSpan.FromMilliseconds(1));
        var fresh = cache.GetResult<int>("a")!;
        time.Advance(TimeSpan.FromMilliseconds(1));
        var stale = cache.GetResult<int>("a")!;

        Assert.Equal(7, fresh.Value);
        Assert.False(fresh.IsStale);
        Assert.Equal(storedAt, fresh.StoredAt);
        Assert.True(stale.IsStale);
        Assert.Equal(7, stale.Value);
    }

    /// <summary>
    /// A stale value is removed one hour after it went stale.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StaleValueIsGoneAfterOneHour()
    {
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, maxEntries: 10_000, log: new ListLog());
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(7),
            FreshFor = FreshFor,
        });

        time.Advance(FreshFor + TimeSpan.FromHours(1));
        Assert.NotNull(cache.GetResult<int>("a"));
        time.Advance(TimeSpan.FromMilliseconds(1));

        Assert.Null(cache.GetResult<int>("a"));
    }

    /// <summary>
    /// Many callers for one key share one fetch, and all get its value.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CallersOfOneKeyShareOneFetch()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());
        var release = new TaskCompletionSource<int>(TaskCreationOptions.RunContinuationsAsynchronously);
        var fetches = 0;
        Task<int> Fetch(CancellationToken token)
        {
            Interlocked.Increment(ref fetches);
            return release.Task;
        }

        var callers = Enumerable.Range(0, 1000)
            .Select(_ => cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
            {
                Key = "a",
                Fetch = Fetch,
                FreshFor = FreshFor,
            }))
            .ToList();
        await Task.Delay(50);
        release.SetResult(5);
        var values = await Task.WhenAll(callers).WaitAsync(TimeSpan.FromSeconds(10));

        Assert.Equal(1, fetches);
        Assert.All(values, value => Assert.Equal(5, value.Value));
    }

    /// <summary>
    /// Two different keys fetch at the same time and do not wait for each other.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task DifferentKeysFetchSeparately()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());
        var release = new TaskCompletionSource<int>(TaskCreationOptions.RunContinuationsAsynchronously);

        var held = cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => release.Task,
            FreshFor = FreshFor,
        });
        var other = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "b",
            Fetch = _ => Task.FromResult(2),
            FreshFor = FreshFor,
        }).WaitAsync(TimeSpan.FromSeconds(10));
        release.SetResult(1);

        Assert.Equal(2, other.Value);
        Assert.Equal(1, (await held).Value);
    }

    /// <summary>
    /// A failed fetch keeps the old value and is not kept. The next call fetches again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailedFetchKeepsTheOldValueAndIsTriedAgain()
    {
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, maxEntries: 10_000, log: new ListLog());
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });
        time.Advance(FreshFor);

        var kept = await cache.GetOrUpdateAsync<int>(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => throw new InvalidOperationException("down"),
            FreshFor = FreshFor,
        });
        var again = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(2),
            FreshFor = FreshFor,
        });

        Assert.Equal(1, kept.Value);
        Assert.True(kept.IsStale);
        Assert.Equal(2, again.Value);
        Assert.False(cache.GetResult<int>("a")!.IsStale);
    }

    /// <summary>
    /// A fetch that already ended with a fresh value is not run again by a late caller.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FreshValueIsNotFetchedAgain()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());
        var fetches = 0;
        Task<int> Fetch(CancellationToken token)
        {
            return Task.FromResult(Interlocked.Increment(ref fetches));
        }

        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = Fetch,
            FreshFor = FreshFor,
        });
        var second = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = Fetch,
            FreshFor = FreshFor,
        });

        Assert.Equal(1, second.Value);
        Assert.Equal(1, fetches);
    }

    /// <summary>
    /// A caller that stops waiting does not stop the fetch for the other callers.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CanceledCallerDoesNotStopTheFetch()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());
        var release = new TaskCompletionSource<int>(TaskCreationOptions.RunContinuationsAsynchronously);
        using var source = new CancellationTokenSource();
        var fetchToken = CancellationToken.None;
        Task<int> Fetch(CancellationToken token)
        {
            fetchToken = token;
            return release.Task;
        }

        var leaving = cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = Fetch,
            FreshFor = FreshFor,
            Cancellation = source.Token,
        });
        var staying = cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = Fetch,
            FreshFor = FreshFor,
        });
        await source.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => leaving);
        release.SetResult(9);

        Assert.Equal(9, (await staying.WaitAsync(TimeSpan.FromSeconds(10))).Value);
        Assert.False(fetchToken.CanBeCanceled);
    }

    /// <summary>
    /// A removed key gives no result.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task RemovedKeyGivesNoResult()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });

        cache.Remove(new RemoveCacheCriteria { Key = "a" });

        Assert.Null(cache.GetResult<int>("a"));
    }

    /// <summary>
    /// An update removes the entries that ended their stale time, and keeps the entries that are still inside it.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UpdateRemovesOnlyEntriesPastTheirStaleTime()
    {
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, maxEntries: 10_000, log: new ListLog());
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "past",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });
        time.Advance(FreshFor + TimeSpan.FromHours(1));
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "edge",
            Fetch = _ => Task.FromResult(2),
            FreshFor = FreshFor,
        });
        Assert.Equal(2, cache.Count);

        time.Advance(FreshFor + TimeSpan.FromHours(1) + TimeSpan.FromMilliseconds(1));
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "new",
            Fetch = _ => Task.FromResult(3),
            FreshFor = FreshFor,
        });

        Assert.Equal(1, cache.Count);
        Assert.Equal(3, cache.GetResult<int>("new")!.Value);
    }

    /// <summary>
    /// A full cache removes the entry that is closest to its end.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FullCacheRemovesTheEntryClosestToItsEnd()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 2, log: new ListLog());
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "short",
            Fetch = _ => Task.FromResult(1),
            FreshFor = TimeSpan.FromSeconds(10),
        });
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "long",
            Fetch = _ => Task.FromResult(2),
            FreshFor = TimeSpan.FromSeconds(100),
        });
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "medium",
            Fetch = _ => Task.FromResult(3),
            FreshFor = TimeSpan.FromSeconds(50),
        });

        Assert.Equal(2, cache.Count);
        Assert.Null(cache.GetResult<int>("short"));
        Assert.NotNull(cache.GetResult<int>("long"));
        Assert.NotNull(cache.GetResult<int>("medium"));
    }

    /// <summary>
    /// The sweep runs at most once a minute, and it runs when a full minute has passed.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SweepRunsOnceAMinute()
    {
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, maxEntries: 10_000, log: new ListLog());
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "expired",
            Fetch = _ => Task.FromResult(1),
            FreshFor = TimeSpan.FromHours(-2),
        });
        time.Advance(TimeSpan.FromMinutes(1) - TimeSpan.FromMilliseconds(1));
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "b",
            Fetch = _ => Task.FromResult(2),
            FreshFor = FreshFor,
        });
        Assert.Equal(2, cache.Count);

        time.Advance(TimeSpan.FromMilliseconds(1));
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "c",
            Fetch = _ => Task.FromResult(3),
            FreshFor = FreshFor,
        });

        Assert.Equal(2, cache.Count);
    }

    /// <summary>
    /// Many removals in one minute give one warning with the count, and the next minute gives another.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FullCacheWarnsOnceAMinute()
    {
        var time = new FakeTimeProvider();
        var log = new ListLog();
        var cache = new CacheUtility(time, maxEntries: 1, log);

        foreach (var key in new[] { "a", "b", "c", "d" })
        {
            await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
            {
                Key = key,
                Fetch = _ => Task.FromResult(1),
                FreshFor = FreshFor,
            });
        }

        var first = Assert.Single(log.Warnings);
        Assert.Equal("The cache is full ({Max} entries): {Removed} entries that expire first were removed.", first.Template);
        Assert.Equal([1, 1], first.Values);

        time.Advance(TimeSpan.FromMinutes(1) - TimeSpan.FromMilliseconds(1));
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "e",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });
        Assert.Single(log.Warnings);

        time.Advance(TimeSpan.FromMilliseconds(1));
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "f",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });
        Assert.Equal(2, log.Warnings.Count);
        Assert.Equal([1, 4], log.Warnings[1].Values);
    }

    /// <summary>
    /// A cache that does not reach its cap writes no warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CacheBelowTheCapWritesNoWarning()
    {
        var log = new ListLog();
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 2, log);

        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "b",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });

        Assert.Empty(log.Warnings);
    }

    private static ServiceProvider Build(string? maxEntries)
    {
        var settings = new Dictionary<string, string?> { ["Cache:MaxEntries"] = maxEntries };
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        var services = new ServiceCollection();
        services.AddSingleton(typeof(ILogger<>), typeof(NullLogger<>));
        services.AddUtilities(configuration);
        return services.BuildServiceProvider();
    }

    /// <summary>
    /// The cache keeps no more entries than the configured value.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CapComesFromConfiguration()
    {
        using var provider = Build("2");
        var cache = (CacheUtility)provider.GetRequiredService<ICacheUtility>();

        foreach (var key in new[] { "a", "b", "c" })
        {
            await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
            {
                Key = key,
                Fetch = _ => Task.FromResult(1),
                FreshFor = FreshFor,
            });
        }

        Assert.Equal(2, cache.Count);
    }

    /// <summary>
    /// A missing or wrong value fails when the host starts, and the failure names the rule.
    /// </summary>
    /// <param name="value">The wrong value, or null when the setting is missing.</param>
    [Theory]
    [InlineData(null)]
    [InlineData("0")]
    [InlineData("-1")]
    public void InvalidMaxEntriesFailsOnStart(string? value)
    {
        using var provider = Build(value);

        var error = Assert.Throws<OptionsValidationException>(() => provider.GetRequiredService<IStartupValidator>().Validate());

        Assert.Contains("MaxEntries must be above zero", error.Message);
    }

    /// <summary>
    /// A fresh value is given as it is, the fetch does not run, and the cache writes a hit line.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetOrUpdateGivesAFreshValueWithoutAFetch()
    {
        var log = new ListLog();
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: log);
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });
        var fetches = 0;

        var result = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(++fetches),
            FreshFor = FreshFor,
        });

        Assert.Equal(1, result.Value);
        Assert.False(result.IsStale);
        Assert.Equal(0, fetches);
        Assert.Single(log.Lines, "Information: {Key}: cache hit.");
    }

    /// <summary>
    /// A key with no kept value is fetched once and kept.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetOrUpdateFetchesAMissingValueAndKeepsIt()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());
        var fetches = 0;

        var first = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(++fetches),
            FreshFor = FreshFor,
        });
        var second = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(++fetches),
            FreshFor = FreshFor,
        });

        Assert.Equal(1, first.Value);
        Assert.Equal(1, second.Value);
        Assert.Equal(1, fetches);
    }

    /// <summary>
    /// A failed fetch gives the old value marked stale, and the cache writes a warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetOrUpdateGivesTheOldValueWhenTheFetchFails()
    {
        var time = new FakeTimeProvider();
        var log = new ListLog();
        var cache = new CacheUtility(time, maxEntries: 10_000, log: log);
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });
        time.Advance(FreshFor);

        var result = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => throw new InvalidOperationException("down"),
            FreshFor = FreshFor,
        });

        Assert.Equal(1, result.Value);
        Assert.True(result.IsStale);
        Assert.Contains(log.Lines, line => line.StartsWith("Warning: {Key}: the fetch failed", StringComparison.Ordinal));
    }

    /// <summary>
    /// A failed fetch with nothing kept throws the error.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetOrUpdateThrowsWhenTheFetchFailsAndNothingIsKept()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
            {
                Key = "a",
                Fetch = _ => throw new InvalidOperationException("down"),
                FreshFor = FreshFor,
            }));
    }

    /// <summary>
    /// A caller that canceled does not get the old value.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetOrUpdateThrowsForACanceledCallerEvenWhenAnOldValueIsKept()
    {
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, maxEntries: 10_000, log: new ListLog());
        await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(1),
            FreshFor = FreshFor,
        });
        time.Advance(FreshFor);
        using var source = new CancellationTokenSource();
        var never = new TaskCompletionSource<int>();

        var call = cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => never.Task,
            FreshFor = FreshFor,
            Cancellation = source.Token,
        });
        await source.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => call);
    }

    private sealed class ListLog : ILog<CacheUtility>
    {
        public List<(string Template, object?[] Values)> Warnings { get; } = [];

        public List<string> Lines { get; } = [];

        public void Information(string messageTemplate, params object?[] values)
        {
            Lines.Add("Information: " + messageTemplate);
        }

        public void Warning(string messageTemplate, params object?[] values)
        {
            Warnings.Add((messageTemplate, values));
        }

        public void Warning(Exception exception, string messageTemplate, params object?[] values)
        {
            Lines.Add("Warning: " + messageTemplate);
        }

        public void Failure(Exception exception, string messageTemplate, params object?[] values)
        {
        }
    }

    /// <summary>
    /// A value that the fetch just made is fresh.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task NewValueIsNotStale()
    {
        var cache = new CacheUtility(new FakeTimeProvider(), maxEntries: 10_000, log: new ListLog());

        var result = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<int>
        {
            Key = "a",
            Fetch = _ => Task.FromResult(7),
            FreshFor = FreshFor,
        });

        Assert.False(result.IsStale);
    }
}

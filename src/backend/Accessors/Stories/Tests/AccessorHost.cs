using NewsFeed.Common;
using NewsFeed.Utilities;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// The real accessor with the real cache and the real client, on a fake handler. The client does not retry, so every request count is exact.
/// </summary>
internal sealed class AccessorHost : IDisposable
{
    private readonly ServiceProvider provider;

    /// <summary>
    /// Creates the host.
    /// </summary>
    /// <param name="handler">The fake handler that answers the requests.</param>
    /// <param name="settings">The configuration values, or null for the defaults.</param>
    /// <param name="logs">A log provider that keeps the messages, or null to drop them.</param>
    public AccessorHost(HttpMessageHandler handler, Dictionary<string, string?>? settings = null, ILoggerProvider? logs = null)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(TestSettings.WithAddresses(settings)).Build();
        var services = new ServiceCollection();
        services.AddLogging(builder => builder.AddProvider(logs ?? new ListLoggerProvider()));
        services.AddAccessors(configuration, resilience =>
        {
            resilience.Retry.ShouldHandle = _ => ValueTask.FromResult(false);
            resilience.CircuitBreaker.MinimumThroughput = 1_000_000;
        });
        services.AddHttpClient(HackerNewsHttpClient.ClientName)
            .ConfigurePrimaryHttpMessageHandler(() => handler);
        provider = services.BuildServiceProvider();
    }

    /// <summary>
    /// The accessor under test.
    /// </summary>
    public StoriesAccessor Accessor => (StoriesAccessor)provider.GetRequiredService<IStoriesAccessor>();

    /// <summary>
    /// The cache of the accessor.
    /// </summary>
    public ICacheUtility Cache => provider.GetRequiredService<ICacheUtility>();

    /// <summary>
    /// The log of the cache.
    /// </summary>
    public ILog<CacheUtility> CacheLog => provider.GetRequiredService<ILog<CacheUtility>>();

    /// <summary>
    /// Creates a second accessor on the same client, with its own clock and its own cache.
    /// </summary>
    /// <param name="time">The clock.</param>
    /// <param name="cache">The cache, or null for the cache of the host.</param>
    /// <returns>The accessor.</returns>
    public StoriesAccessor CreateAccessor(TimeProvider time, ICacheUtility? cache = null)
    {
        return new StoriesAccessor(
            provider.GetRequiredService<HackerNewsHttpClient>(),
            cache ?? new CacheUtility(time, maxEntries: 10_000, CacheLog),
            provider.GetRequiredService<IOptions<StoriesOptions>>(),
            time,
            provider.GetRequiredService<ILog<StoriesAccessor>>());
    }

    /// <summary>
    /// Loads one feed on a new host.
    /// </summary>
    /// <param name="handler">The fake handler.</param>
    /// <param name="settings">The configuration values, or null for the defaults.</param>
    /// <param name="feed">The feed.</param>
    /// <returns>The snapshot.</returns>
    public static async Task<StoriesSnapshot> LoadAsync(HttpMessageHandler handler, Dictionary<string, string?>? settings = null, FeedKind feed = FeedKind.Top)
    {
        using var host = new AccessorHost(handler, settings);
        return await host.Accessor.GetSnapshotAsync(feed);
    }

    /// <inheritdoc />
    public void Dispose()
    {
        provider.Dispose();
    }
}

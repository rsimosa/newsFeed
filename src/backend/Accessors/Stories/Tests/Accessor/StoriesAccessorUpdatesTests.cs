using System.Net;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the refresh of items through updates.json.
/// </summary>
public class StoriesAccessorUpdatesTests
{
    private static async Task ReloadAsync(AccessorHost host)
    {
        host.Cache.Remove(new RemoveCacheCriteria { Key = "feed:Top" });
        host.Cache.Remove(new RemoveCacheCriteria { Key = "updates" });
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);
    }

    private static FakeHttpMessageHandler HandlerWithUpdates(Func<HttpResponseMessage> updates)
    {
        return FakeHttpMessageHandler.Feed("[1,2,3]", updatesBody: updates);
    }

    /// <summary>
    /// A warm refresh with no change fetches no item.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task WarmRefreshWithNoChangeFetchesNoItem()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2,3]");
        using var host = new AccessorHost(handler);
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        var itemsBefore = handler.ItemRequests().Count;
        host.Cache.Remove(new RemoveCacheCriteria { Key = "feed:Top" });
        host.Cache.Remove(new RemoveCacheCriteria { Key = "updates" });

        var snapshot = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(3, itemsBefore);
        Assert.Equal(3, handler.ItemRequests().Count);
        Assert.Equal(3, snapshot.Stories.Count);
    }

    /// <summary>
    /// An item that updates.json names is fetched again and the others are not.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ItemNamedInUpdatesIsFetchedAgainAndOthersAreNot()
    {
        var handler = HandlerWithUpdates(() => FakeHttpMessageHandler.Reply(HttpStatusCode.OK, """{"items":[2]}"""));
        using var host = new AccessorHost(handler);
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        handler.Requests.Clear();

        await ReloadAsync(host);

        Assert.Equal([2L], handler.ItemRequests());
    }

    /// <summary>
    /// An updates.json that fails or holds invalid JSON does not fail the feed.
    /// </summary>
    /// <param name="status">The status code of the updates answer.</param>
    /// <param name="body">The body of the updates answer.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(HttpStatusCode.BadRequest, "")]
    [InlineData(HttpStatusCode.OK, "{\"items\":[1")]
    public async Task BadUpdatesStillReturnTheFeed(HttpStatusCode status, string body)
    {
        var handler = HandlerWithUpdates(() => FakeHttpMessageHandler.Reply(status, body));

        var snapshot = await AccessorHost.LoadAsync(handler);

        Assert.Equal(3, snapshot.Stories.Count);
    }

    /// <summary>
    /// A failing updates.json writes a warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailingUpdatesWritesAWarning()
    {
        var handler = HandlerWithUpdates(() => FakeHttpMessageHandler.Reply(HttpStatusCode.BadRequest));
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(handler, logs: logs);

        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Contains("Warning: The list of updated items could not be read. Cached items are kept.", logs.Messages);
    }

    /// <summary>
    /// The accessor asks for updates.json at most once in ten seconds.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UpdatesRequestIsSkippedWithinTenSeconds()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2,3]");
        using var host = new AccessorHost(handler);
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        host.Cache.Remove(new RemoveCacheCriteria { Key = "feed:Top" });
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        Assert.Equal(1, handler.UpdatesRequests());

        host.Cache.Remove(new RemoveCacheCriteria { Key = "updates" });
        host.Cache.Remove(new RemoveCacheCriteria { Key = "feed:Top" });
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(2, handler.UpdatesRequests());
    }

    /// <summary>
    /// The changed item ids of updates.json are kept for ten seconds.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ChangedItemIdsAreKept()
    {
        var handler = HandlerWithUpdates(() => FakeHttpMessageHandler.Reply(HttpStatusCode.OK, """{"items":[2,3]}"""));
        using var host = new AccessorHost(handler);

        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal([2L, 3L], ((CacheUtility)host.Cache).GetResult<IReadOnlyList<long>>("updates")!.Value);
    }

    /// <summary>
    /// An updates.json answer of null keeps an empty list of changed ids and writes no warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task NullUpdatesKeepNoChangedIdsAndWriteNoWarning()
    {
        var handler = HandlerWithUpdates(() => FakeHttpMessageHandler.Reply(HttpStatusCode.OK, "null"));
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(handler, logs: logs);

        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Empty(((CacheUtility)host.Cache).GetResult<IReadOnlyList<long>>("updates")!.Value);
        Assert.DoesNotContain(logs.Messages, message => message.Contains("could not be read", StringComparison.Ordinal));
    }

    /// <summary>
    /// A failing updates.json keeps an empty list of changed ids.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailingUpdatesKeepNoChangedIds()
    {
        var handler = HandlerWithUpdates(() => FakeHttpMessageHandler.Reply(HttpStatusCode.BadRequest));
        using var host = new AccessorHost(handler);

        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Empty(((CacheUtility)host.Cache).GetResult<IReadOnlyList<long>>("updates")!.Value);
    }
}

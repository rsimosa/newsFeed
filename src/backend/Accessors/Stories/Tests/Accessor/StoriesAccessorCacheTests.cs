using System.Net;
using NewsFeed.Common;
using Microsoft.Extensions.Time.Testing;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for what the stories accessor keeps in the cache and for how long.
/// </summary>
public class StoriesAccessorCacheTests
{
    /// <summary>
    /// A failed feed load is not cached, so the next call loads the feed again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailedFeedLoadIsNotCached()
    {
        var lists = 0;
        var handler = new FakeHttpMessageHandler((request, _) =>
        {
            if (FakeHttpMessageHandler.IsUpdates(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates));
            }

            if (FakeHttpMessageHandler.IsItem(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.ItemJson(FakeHttpMessageHandler.ItemId(request))));
            }

            if (Interlocked.Increment(ref lists) == 1)
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError));
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, "[1,2,3]"));
        });
        using var host = new AccessorHost(handler);

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetSnapshotAsync(FeedKind.Top));
        var snapshot = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal([1L, 2L, 3L], FakeHnData.Ids(snapshot.Stories));
    }

    /// <summary>
    /// A feed of 500 stories with the longest titles and URLs is cached, so two calls cause one list request.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task WorstCaseFeedIsCached()
    {
        var title = new string('\u00e9', 300);
        var url = "https://example.com/" + new string('a', 2048 - "https://example.com/".Length);
        var ids = FakeHnData.Range(1, 500);
        var handler = FakeHttpMessageHandler.Feed(
            FakeHnData.ListBody(ids),
            id => $$"""{"id":{{id}},"type":"story","by":"ann","time":1700000000,"title":"{{title}}","url":"{{url}}"}""");
        using var host = new AccessorHost(handler);

        var first = await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        var second = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(500, first.Stories.Count);
        Assert.Equal(500, second.Stories.Count);
        Assert.All(second.Stories, story =>
        {
            Assert.Equal(300, story.Title.Length);
            Assert.Equal(2048, story.Url?.Length);
        });
        Assert.Equal(1, handler.ListRequests());
    }

    /// <summary>
    /// The feed expires after the fresh time, so a later call loads it again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedExpiresAfterFreshFor()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2]");
        using var host = new AccessorHost(handler, new() { ["Stories:FreshFor"] = "00:00:00.200" });
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);

        await accessor.GetSnapshotAsync(FeedKind.Top);
        time.Advance(TimeSpan.FromMilliseconds(600));
        await accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(2, handler.ListRequests());
    }

    /// <summary>
    /// The time stamp of a snapshot is taken when the feed loads and stays with the cached value.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SnapshotKeepsTheTimeOfTheLoad()
    {
        var time = new FakeTimeProvider(new DateTimeOffset(2026, 12, 1, 0, 0, 0, TimeSpan.Zero));
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[1]"));
        var accessor = host.CreateAccessor(time);

        var first = await accessor.GetSnapshotAsync(FeedKind.Top);
        time.Advance(TimeSpan.FromSeconds(30));
        var second = await accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(time.GetUtcNow() - TimeSpan.FromSeconds(30), first.FetchedAt);
        Assert.Equal(first.FetchedAt, second.FetchedAt);
    }

    /// <summary>
    /// An item that the source deleted is cached as missing, so the next feed load does not request it again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task DeletedItemIsRequestedOneTime()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2]", DeletedFirstItem);
        using var host = new AccessorHost(handler);

        var first = await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        host.Cache.Remove(new RemoveCacheCriteria { Key = "feed:Top" });
        var second = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal([2L], FakeHnData.Ids(first.Stories));
        Assert.Equal([2L], FakeHnData.Ids(second.Stories));
        Assert.Equal([1L, 2L], handler.ItemRequests().Order());
    }

    private static string DeletedFirstItem(long id)
    {
        if (id == 1)
        {
            return """{"id":1,"deleted":true}""";
        }

        return FakeHttpMessageHandler.ItemJson(id);
    }

    /// <summary>
    /// An item that failed is not cached, so the next feed load requests it again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailedItemIsRequestedAgain()
    {
        var handler = new FakeHttpMessageHandler((request, _) =>
        {
            var body = "[1,2]";
            var status = HttpStatusCode.OK;
            if (FakeHttpMessageHandler.IsUpdates(request))
            {
                body = FakeHttpMessageHandler.NoUpdates;
            }
            else if (FakeHttpMessageHandler.IsItem(request))
            {
                var id = FakeHttpMessageHandler.ItemId(request);
                body = FakeHttpMessageHandler.ItemJson(id);
                if (id == 2)
                {
                    status = HttpStatusCode.InternalServerError;
                }
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(status, body));
        });
        using var host = new AccessorHost(handler);

        var first = await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        host.Cache.Remove(new RemoveCacheCriteria { Key = "feed:Top" });
        var second = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal([1L], FakeHnData.Ids(first.Stories));
        Assert.Equal([1L], FakeHnData.Ids(second.Stories));
        Assert.Equal([1L, 2L, 2L], handler.ItemRequests().Order());
    }

    /// <summary>
    /// A caller that cancels does not stop the load of another caller of the same feed.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ACanceledCallerDoesNotStopTheLoadOfAnotherCaller()
    {
        var handler = FakeHttpMessageHandler.HoldList("[1,2,3]", out var arrived, out var release);
        using var host = new AccessorHost(handler);
        using var source = new CancellationTokenSource();
        var canceled = host.Accessor.GetSnapshotAsync(FeedKind.Top, source.Token);
        await TestWait.WithinAsync(arrived);
        var waiting = host.Accessor.GetSnapshotAsync(FeedKind.Top);

        await source.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => TestWait.WithinAsync(canceled));
        release.SetResult();
        var snapshot = await TestWait.WithinAsync(waiting);

        Assert.Equal([1L, 2L, 3L], FakeHnData.Ids(snapshot.Stories));
        Assert.Equal(1, handler.ListRequests());
    }
}

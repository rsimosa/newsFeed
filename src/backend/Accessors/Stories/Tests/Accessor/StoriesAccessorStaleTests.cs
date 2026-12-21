using System.Net;
using Microsoft.Extensions.Time.Testing;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the last good snapshot that the stories accessor serves when Hacker News does not answer.
/// </summary>
public class StoriesAccessorStaleTests
{
    private static readonly Dictionary<string, string?> ShortFreshTime = new() { ["Stories:FreshFor"] = "00:00:00.050" };

    /// <summary>
    /// After the fresh time, a failing reload gives the last good snapshot marked as stale.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailingReloadServesTheLastGoodSnapshotAsStale()
    {
        var down = false;
        var handler = new FakeHttpMessageHandler((request, _) => Task.FromResult(Answer(request, down)));
        using var host = new AccessorHost(handler, ShortFreshTime);
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        var first = await accessor.GetSnapshotAsync(FeedKind.Top);
        down = true;
        time.Advance(TimeSpan.FromMilliseconds(100));

        var second = await accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.False(first.IsStale);
        Assert.True(second.IsStale);
        Assert.Equal(first.FetchedAt, second.FetchedAt);
        Assert.Equal(FakeHnData.Ids(first.Stories), FakeHnData.Ids(second.Stories));
    }

    /// <summary>
    /// When Hacker News answers again, the snapshot is new and is not stale.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SnapshotIsFreshAgainWhenHackerNewsAnswersAgain()
    {
        var down = false;
        var handler = new FakeHttpMessageHandler((request, _) => Task.FromResult(Answer(request, down)));
        using var host = new AccessorHost(handler, ShortFreshTime);
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        await accessor.GetSnapshotAsync(FeedKind.Top);
        down = true;
        time.Advance(TimeSpan.FromMilliseconds(100));
        await accessor.GetSnapshotAsync(FeedKind.Top);
        down = false;
        time.Advance(TimeSpan.FromMilliseconds(100));

        var third = await accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.False(third.IsStale);
    }

    /// <summary>
    /// A feed that never loaded has no snapshot, so a failing load still throws.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedThatNeverLoadedStillThrows()
    {
        var down = false;
        var handler = new FakeHttpMessageHandler((request, _) => Task.FromResult(Answer(request, down)));
        using var host = new AccessorHost(handler, ShortFreshTime);
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        await accessor.GetSnapshotAsync(FeedKind.Top);
        down = true;

        await Assert.ThrowsAsync<NewsFeedException>(
            () => accessor.GetSnapshotAsync(FeedKind.New));
    }

    private static HttpResponseMessage Answer(HttpRequestMessage request, bool down)
    {
        if (down)
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError);
        }

        if (FakeHttpMessageHandler.IsUpdates(request))
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates);
        }

        if (FakeHttpMessageHandler.IsItem(request))
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.ItemJson(FakeHttpMessageHandler.ItemId(request)));
        }

        return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHnData.ListBody(FakeHnData.Range(1, 3)));
    }
}

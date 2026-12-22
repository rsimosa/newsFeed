using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the first load of a feed in the stories accessor.
/// </summary>
public class StoriesAccessorColdStartTests
{
    /// <summary>
    /// The first load gives the stories in feed order with ranks from 1.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FirstLoadRanksTheStoriesInFeedOrder()
    {
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[30,10,20]"));

        Assert.Equal([30L, 10L, 20L], FakeHnData.Ids(snapshot.Stories));
        Assert.Equal([1, 2, 3], snapshot.Stories.Select(story => story.Rank));
    }

    /// <summary>
    /// Each feed has its own cache entry and its own list request.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task EachFeedHasItsOwnCache()
    {
        var handler = FakeHttpMessageHandler.Feed(FakeHnData.ListBody(FakeHnData.Range(1, 3)));
        using var host = new AccessorHost(handler);

        var top = await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        var best = await host.Accessor.GetSnapshotAsync(FeedKind.Best);

        Assert.NotSame(top, best);
        Assert.Equal(FakeHnData.Range(1, 3), FakeHnData.Ids(top.Stories));
        Assert.Equal(FakeHnData.Range(1, 3), FakeHnData.Ids(best.Stories));
        Assert.Equal(1, handler.Count(request => request.RequestUri!.AbsolutePath.EndsWith("/topstories.json", StringComparison.Ordinal)));
        Assert.Equal(1, handler.Count(request => request.RequestUri!.AbsolutePath.EndsWith("/beststories.json", StringComparison.Ordinal)));
    }

}

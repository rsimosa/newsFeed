using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the content of the snapshots of the stories accessor.
/// </summary>
public class StoriesAccessorContentTests
{
    /// <summary>
    /// A new feed answer replaces the stories.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task NewFeedAnswerReplacesTheStories()
    {
        var list = FakeHnData.ListBody(FakeHnData.Range(1, 3));
        var handler = new FakeHttpMessageHandler((request, _) =>
        {
            var body = Volatile.Read(ref list);
            if (FakeHttpMessageHandler.IsUpdates(request))
            {
                body = FakeHttpMessageHandler.NoUpdates;
            }
            else if (FakeHttpMessageHandler.IsItem(request))
            {
                body = FakeHttpMessageHandler.ItemJson(FakeHttpMessageHandler.ItemId(request));
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(System.Net.HttpStatusCode.OK, body));
        });
        using var host = new AccessorHost(handler);
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        host.Cache.Remove(new RemoveCacheCriteria { Key = "feed:Top" });
        Volatile.Write(ref list, FakeHnData.ListBody(FakeHnData.Range(2, 5)));

        var second = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(FakeHnData.Range(2, 5), FakeHnData.Ids(second.Stories));
        Assert.Equal([1, 2, 3, 4], second.Stories.Select(story => story.Rank));
    }

    /// <summary>
    /// A feed of six hundred stories gives at most five hundred stories.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedOfSixHundredStoriesGivesAtMostFiveHundredStories()
    {
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed(FakeHnData.ListBody(FakeHnData.Range(1, 600))));

        Assert.Equal(FakeHnData.Range(1, 500), FakeHnData.Ids(snapshot.Stories));
    }

    /// <summary>
    /// The first page holds the first stories in feed order, with the totals and the time of the load.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FirstPageHoldsTheFirstStoriesWithTheTotals()
    {
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed(FakeHnData.ListBody(FakeHnData.Range(1, 5))));

        var result = await host.Accessor.GetStoriesAsync(TopCriteria(2));

        var page = result.Page;
        Assert.Equal([1L, 2L], FakeHnData.Ids(page.Stories));
        Assert.Equal(5, page.Total);
        Assert.Equal(3, page.PageCount);
        Assert.Equal(1, page.Page);
        Assert.Equal(2, page.PageSize);
        Assert.False(page.IsStale);
        Assert.Equal((await host.Accessor.GetSnapshotAsync(FeedKind.Top)).FetchedAt, page.UpdatedAt);
    }

    /// <summary>
    /// An empty feed gives an empty first page with no pages.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task EmptyFeedGivesAnEmptyFirstPage()
    {
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[]"));

        var result = await host.Accessor.GetStoriesAsync(TopCriteria(10));

        Assert.Empty(result.Page.Stories);
        Assert.Equal(0, result.Page.Total);
        Assert.Equal(0, result.Page.PageCount);
    }

    private static GetFeedStoriesCriteria TopCriteria(int pageSize)
    {
        return new GetFeedStoriesCriteria
        {
            Query = new StoriesQuery
            {
                Feed = FeedKind.Top,
                Trending = false,
                Page = 1,
                PageSize = pageSize,
                Sort = StoriesSort.Rank,
                OnlyWithLink = false,
            },
        };
    }
}

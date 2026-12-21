using NewsFeed.Common;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the page that the stories accessor returns.
/// </summary>
public class StoriesAccessorPageTests
{
    /// <summary>
    /// The accessor returns only the page of the query, with the totals of the whole feed.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PageHoldsOnlyTheStoriesOfTheRequestedPage()
    {
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[3,2,1]"));

        var page = (await host.Accessor.GetStoriesAsync(new GetFeedStoriesCriteria { Query = Query(pageSize: 2, page: 2, sort: StoriesSort.Rank) })).Page;

        Assert.Equal(["1"], page.Stories.Select(story => story.Id));
        Assert.Equal(3, page.Total);
        Assert.Equal(2, page.PageCount);
    }
}

using NewsFeed.Accessors;
using NewsFeed.Common;
using NSubstitute;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Managers.Tests;

/// <summary>
/// Tests for the page query of the stories manager.
/// </summary>
public class FeedManagerPageTests : FeedManagerTestBase
{
    /// <summary>
    /// The manager gives the query to the accessor and returns the page of the accessor.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ManagerReturnsThePageOfTheAccessor()
    {
        var query = Query();
        var expected = new StoriesPage
        {
            Stories = [],
            Total = 0,
            PageCount = 0,
            Page = 1,
            PageSize = 20,
            UpdatedAt = Start,
        };
        Accessor.GetStoriesAsync(Arg.Is<GetFeedStoriesCriteria>(criteria => criteria.Query == query)).Returns(new GetFeedStoriesResult { Page = expected });
        var manager = CreateManager();

        var page = await manager.GetStoriesAsync(new GetStoriesCriteria { Query = query });

        Assert.Same(expected, page.Page);
    }

    /// <summary>
    /// The token of the criteria of the page reaches the criteria of the accessor.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CancellationTokenReachesTheAccessor()
    {
        using var source = new CancellationTokenSource();
        await source.CancelAsync();
        Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>()).Returns(new GetFeedStoriesResult
        {
            Page = new StoriesPage
            {
                Stories = [],
                Total = 0,
                PageCount = 0,
                Page = 1,
                PageSize = 20,
                UpdatedAt = Start,
            }
        });
        var manager = CreateManager();

        await manager.GetStoriesAsync(new GetStoriesCriteria
        {
            Query = Query(),
            Cancellation = source.Token,
        });

        await Accessor.Received(1).GetStoriesAsync(Arg.Is<GetFeedStoriesCriteria>(criteria => criteria.Cancellation == source.Token && criteria.Cancellation.IsCancellationRequested));
    }
}

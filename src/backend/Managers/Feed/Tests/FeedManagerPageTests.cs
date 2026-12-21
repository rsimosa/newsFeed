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
        var query = Query(feed: FeedKind.Best);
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

    /// <summary>
    /// A query with a value that is not allowed throws before the accessor is called, and the error names the field.
    /// </summary>
    /// <param name="field">The field that the error must name.</param>
    /// <param name="page">The page number.</param>
    /// <param name="pageSize">The page size.</param>
    /// <param name="sort">The sort order.</param>
    /// <param name="feed">The feed.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("page", 0, 10, StoriesSort.Rank, FeedKind.Top)]
    [InlineData("page", int.MaxValue, 10, StoriesSort.Rank, FeedKind.Top)]
    [InlineData("pageSize", 1, 0, StoriesSort.Rank, FeedKind.Top)]
    [InlineData("pageSize", 1, 51, StoriesSort.Rank, FeedKind.Top)]
    [InlineData("sort", 1, 10, (StoriesSort)99, FeedKind.Top)]
    [InlineData("feed", 1, 10, StoriesSort.Rank, (FeedKind)99)]
    public async Task QueryWithAValueThatIsNotAllowedThrowsBeforeTheAccessor(string field, int page, int pageSize, StoriesSort sort, FeedKind feed)
    {
        var manager = CreateManager();
        var query = Query(page: page, pageSize: pageSize, sort: sort, feed: feed);

        var error = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetStoriesAsync(new GetStoriesCriteria { Query = query }));

        Assert.Contains(field, error.Errors.Keys);
        await Accessor.DidNotReceive().GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>());
    }

    /// <summary>
    /// A type that StoryType does not define throws before the accessor is called, and the error names the field type.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TypeThatIsNotDefinedThrowsBeforeTheAccessor()
    {
        var manager = CreateManager();

        var error = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetStoriesAsync(new GetStoriesCriteria { Query = Query(type: (StoryType)99) }));

        Assert.Equal(["The type is not known."], error.Errors["type"]);
        await Accessor.DidNotReceive().GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>());
    }

    /// <summary>
    /// A defined type and no type reach the accessor.
    /// </summary>
    /// <param name="type">The type, or null.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(null)]
    [InlineData(StoryType.Poll)]
    public async Task DefinedTypeAndNullTypeReachTheAccessor(StoryType? type)
    {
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

        await manager.GetStoriesAsync(new GetStoriesCriteria { Query = Query(type: type) });

        await Accessor.Received(1).GetStoriesAsync(Arg.Is<GetFeedStoriesCriteria>(criteria => criteria.Query.Type == type));
    }

    /// <summary>
    /// The error names every field that is not allowed, not only the first.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ErrorNamesEveryFieldThatIsNotAllowed()
    {
        var manager = CreateManager();

        var error = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetStoriesAsync(new GetStoriesCriteria { Query = Query(page: 0, pageSize: 0) }));

        Assert.Equal(["page", "pageSize"], error.Errors.Keys.Order().ToArray());
    }

    /// <summary>
    /// The error of a field that is not allowed says which values are allowed.
    /// </summary>
    /// <param name="field">The field.</param>
    /// <param name="message">The message that the error must have.</param>
    /// <param name="page">The page number.</param>
    /// <param name="pageSize">The page size.</param>
    /// <param name="sort">The sort order.</param>
    /// <param name="feed">The feed.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("page", "The page must be between 1 and 42949672.", 0, 10, StoriesSort.Rank, FeedKind.Top)]
    [InlineData("pageSize", "The page size must be between 1 and 50.", 1, 0, StoriesSort.Rank, FeedKind.Top)]
    [InlineData("sort", "The sort order is not known.", 1, 10, (StoriesSort)99, FeedKind.Top)]
    [InlineData("feed", "The feed is not known.", 1, 10, StoriesSort.Rank, (FeedKind)99)]
    public async Task ErrorSaysWhichValuesAreAllowed(string field, string message, int page, int pageSize, StoriesSort sort, FeedKind feed)
    {
        var manager = CreateManager();
        var query = Query(page: page, pageSize: pageSize, sort: sort, feed: feed);

        var error = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetStoriesAsync(new GetStoriesCriteria { Query = query }));

        Assert.Equal([message], error.Errors[field]);
    }

    /// <summary>
    /// The edge values of the page and the page size are allowed.
    /// </summary>
    /// <param name="page">The page number.</param>
    /// <param name="pageSize">The page size.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(1, 1)]
    [InlineData(StoriesLimits.MaxPage, StoriesLimits.MaxPageSize)]
    public async Task EdgeValuesOfTheLimitsReachTheAccessor(int page, int pageSize)
    {
        Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>()).Returns(new GetFeedStoriesResult
        {
            Page = new StoriesPage
            {
                Stories = [],
                Total = 0,
                PageCount = 0,
                Page = page,
                PageSize = pageSize,
                UpdatedAt = Start,
            },
        });
        var manager = CreateManager();

        await manager.GetStoriesAsync(new GetStoriesCriteria { Query = Query(page: page, pageSize: pageSize) });

        await Accessor.Received(1).GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>());
    }

    /// <summary>
    /// A search text of 101 characters throws before the accessor is called, and the error names the field search.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SearchTextOfOneHundredAndOneCharactersThrowsBeforeTheAccessor()
    {
        var manager = CreateManager();
        var query = Query(search: new string('a', StoriesLimits.MaxSearchLength + 1));

        var error = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetStoriesAsync(new GetStoriesCriteria { Query = query }));

        Assert.Equal(["The search text must have at most 100 characters."], error.Errors["search"]);
        await Accessor.DidNotReceive().GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>());
    }

    /// <summary>
    /// A search text of 100 characters reaches the accessor.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SearchTextOfOneHundredCharactersReachesTheAccessor()
    {
        Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>()).Returns(new GetFeedStoriesResult
        {
            Page = new StoriesPage
            {
                Stories = [],
                Total = 0,
                PageCount = 0,
                Page = 1,
                PageSize = 10,
                UpdatedAt = Start,
            },
        });
        var manager = CreateManager();
        var query = Query(search: new string('a', StoriesLimits.MaxSearchLength));

        await manager.GetStoriesAsync(new GetStoriesCriteria { Query = query });

        await Accessor.Received(1).GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>());
    }

    /// <summary>
    /// The smallest page and the smallest page size are allowed.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SmallestPageAndPageSizeReachTheAccessor()
    {
        Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>()).Returns(new GetFeedStoriesResult
        {
            Page = new StoriesPage
            {
                Stories = [],
                Total = 0,
                PageCount = 0,
                Page = 1,
                PageSize = 1,
                UpdatedAt = Start,
            },
        });
        var manager = CreateManager();

        await manager.GetStoriesAsync(new GetStoriesCriteria { Query = Query(page: 1, pageSize: 1) });

        await Accessor.Received(1).GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>());
    }
}

using System.Net;
using System.Text.Json;
using NewsFeed.Common;
using NewsFeed.Managers;
using NSubstitute;
using NSubstitute.ExceptionExtensions;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the routes of the stories controller with a fake manager.
/// </summary>
public sealed class StoriesEndpointTests : IDisposable
{
    private static readonly DateTimeOffset Time = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    private readonly TestApiFactory factory = new();

    /// <summary>
    /// Deletes the app.
    /// </summary>
    public void Dispose()
    {
        factory.Dispose();
    }

    /// <summary>
    /// GET /api/v1/stories sends the cache headers.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetStoriesHasCacheHeaders()
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(EmptyPage(1, 10, 0));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");

        Assert.Equal("max-age=30, private", response.Headers.CacheControl?.ToString());
        Assert.Contains("Accept-Encoding", response.Headers.Vary);
    }

    /// <summary>
    /// GET /api/v1/stories answers 200 with the page in the body.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetStoriesReturnsThePage()
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(new GetStoriesResult
        {
            Page = new StoriesPage
            {
                Stories =
                [
                    new Story
                    {
                        Id = "1",
                        Rank = 1,
                        Title = "Rust is great",
                        Url = null,
                        Author = "ann",
                        Time = Time,
                        Points = 0,
                        CommentCount = 0,
                        DiscussionUrl = "https://news.ycombinator.com/item?id=1",
                    },
                ],
                Total = 1,
                PageCount = 1,
                Page = 1,
                PageSize = 10,
                UpdatedAt = Time,
                IsStale = false,
            },
        });
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var root = body.RootElement;
        Assert.Equal("1", root.GetProperty("items").EnumerateArray().Single().GetProperty("id").GetString());
        Assert.Equal(1, root.GetProperty("total").GetInt32());
        Assert.Equal(1, root.GetProperty("page").GetInt32());
        Assert.Equal(10, root.GetProperty("pageSize").GetInt32());
        Assert.Equal(1, root.GetProperty("pageCount").GetInt32());
        Assert.Equal(Time, root.GetProperty("updatedAt").GetDateTimeOffset());
        Assert.False(root.GetProperty("isStale").GetBoolean());
    }

    /// <summary>
    /// GET /api/v1/stories/5/comments answers 200 with the comments in the items list.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetCommentsReturnsTheComments()
    {
        factory.Manager.GetCommentsAsync(Arg.Is<GetCommentsCriteria>(criteria => criteria.StoryId == 5)).Returns(new GetCommentsResult
        {
            Comments =
            [
                new Comment
                {
                    Id = "9",
                    Author = "bob",
                    Time = Time,
                    Text = "Nice",
                },
            ],
        });
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories/5/comments");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var item = body.RootElement.GetProperty("items").EnumerateArray().Single();
        Assert.Equal("9", item.GetProperty("id").GetString());
        Assert.Equal("Nice", item.GetProperty("text").GetString());
    }

    /// <summary>
    /// The page and the page size of the query string reach the manager, and the defaults are page 1 and 10 stories.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <param name="page">The expected page number.</param>
    /// <param name="pageSize">The expected page size.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("", 1, 10)]
    [InlineData("?page=7", 7, 10)]
    [InlineData("?pageSize=50", 1, 50)]
    [InlineData("?page=3&pageSize=5", 3, 5)]
    public async Task PageParametersReachTheManager(string query, int page, int pageSize)
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(EmptyPage(page, pageSize, 60));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories" + query);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await factory.Manager.Received(1).GetStoriesAsync(Arg.Is<GetStoriesCriteria>(criteria => criteria.Query.Page == page && criteria.Query.PageSize == pageSize));
    }

    /// <summary>
    /// The feed parameter picks the feed of the query, and the default feed is Top.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <param name="feed">The expected feed.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("", FeedKind.Top)]
    [InlineData("?feed=Best", FeedKind.Best)]
    [InlineData("?feed=Job", FeedKind.Job)]
    public async Task FeedParameterPicksTheFeed(string query, FeedKind feed)
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(EmptyPage(1, 10, 0));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories" + query);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await factory.Manager.Received(1).GetStoriesAsync(Arg.Is<GetStoriesCriteria>(criteria => criteria.Query.Feed == feed));
    }

    /// <summary>
    /// The trending parameter reaches the manager, and the default is false.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <param name="trending">The expected value.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("", false)]
    [InlineData("?trending=true", true)]
    [InlineData("?trending=false", false)]
    public async Task TrendingParameterReachesTheManager(string query, bool trending)
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(EmptyPage(1, 10, 0));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories" + query);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await factory.Manager.Received(1).GetStoriesAsync(Arg.Is<GetStoriesCriteria>(criteria => criteria.Query.Trending == trending));
    }

    /// <summary>
    /// The sort parameter reaches the manager, and the default is Rank.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <param name="sort">The expected sort.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("", StoriesSort.Rank)]
    [InlineData("?sort=Rank", StoriesSort.Rank)]
    [InlineData("?sort=Newest", StoriesSort.Newest)]
    [InlineData("?sort=Oldest", StoriesSort.Oldest)]
    [InlineData("?sort=Points", StoriesSort.Points)]
    [InlineData("?sort=Comments", StoriesSort.Comments)]
    public async Task SortParameterReachesTheManager(string query, StoriesSort sort)
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(EmptyPage(1, 10, 0));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories" + query);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await factory.Manager.Received(1).GetStoriesAsync(Arg.Is<GetStoriesCriteria>(criteria => criteria.Query.Sort == sort));
    }

    /// <summary>
    /// The hasLink parameter reaches the manager, and the default is false.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <param name="onlyWithLink">The expected value.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("", false)]
    [InlineData("?hasLink=true", true)]
    [InlineData("?hasLink=false", false)]
    public async Task HasLinkParameterReachesTheManager(string query, bool onlyWithLink)
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(EmptyPage(1, 10, 0));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories" + query);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await factory.Manager.Received(1).GetStoriesAsync(Arg.Is<GetStoriesCriteria>(criteria => criteria.Query.OnlyWithLink == onlyWithLink));
    }

    /// <summary>
    /// A text that is not a sort name or a boolean gives 400 with a problem document, and the manager is not called.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("sort=foo")]
    [InlineData("hasLink=maybe")]
    public async Task SortOrHasLinkThatIsNotAValueReturnsProblem(string query)
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?" + query);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        await factory.Manager.DidNotReceive().GetStoriesAsync(Arg.Any<GetStoriesCriteria>());
    }

    /// <summary>
    /// A sort number that the manager rejects gives 400 with a problem document that names the field.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SortNumberThatIsNotDefinedReturnsProblem()
    {
        var errors = new Dictionary<string, string[]> { ["sort"] = ["The sort order is not known."] };
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).ThrowsAsync(new RequestNotValidException(errors));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?sort=7");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.True(body.RootElement.GetProperty("errors").TryGetProperty("sort", out _));
    }

    /// <summary>
    /// The search parameter reaches the manager, and the default is no search.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <param name="search">The expected value.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("", null)]
    [InlineData("?search=rust", "rust")]
    public async Task SearchParameterReachesTheManager(string query, string? search)
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(EmptyPage(1, 10, 0));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories" + query);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await factory.Manager.Received(1).GetStoriesAsync(Arg.Is<GetStoriesCriteria>(criteria => criteria.Query.Search == search));
    }

    /// <summary>
    /// A search text of 101 characters that the manager rejects gives 400 with a problem document that names the field.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SearchTextOfOneHundredAndOneCharactersReturnsProblem()
    {
        var errors = new Dictionary<string, string[]> { ["search"] = ["The search text must have at most 100 characters."] };
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).ThrowsAsync(new RequestNotValidException(errors));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?search=" + new string('a', 101));
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.True(body.RootElement.GetProperty("errors").TryGetProperty("search", out _));
    }

    /// <summary>
    /// A text that is not a boolean gives 400 with a problem document, and the manager is not called.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TrendingThatIsNotABooleanReturnsProblem()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?trending=maybe");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        await factory.Manager.DidNotReceive().GetStoriesAsync(Arg.Any<GetStoriesCriteria>());
    }

    /// <summary>
    /// A text that is not a feed name gives 400 with a problem document, and the manager is not called.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedThatIsNotANameReturnsProblem()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?feed=foo");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        await factory.Manager.DidNotReceive().GetStoriesAsync(Arg.Any<GetStoriesCriteria>());
    }

    /// <summary>
    /// A feed number that the manager rejects gives 400 with a problem document that names the field.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedNumberThatIsNotDefinedReturnsProblem()
    {
        var errors = new Dictionary<string, string[]> { ["feed"] = ["The feed is not known."] };
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).ThrowsAsync(new RequestNotValidException(errors));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?feed=7");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True(body.RootElement.GetProperty("errors").TryGetProperty("feed", out _));
    }

    /// <summary>
    /// A page after the last page has no stories and still has the total and the page count.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PageAfterTheLastPageKeepsTheTotals()
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(EmptyPage(7, 10, 60));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?page=7");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        var root = body.RootElement;
        Assert.Empty(root.GetProperty("items").EnumerateArray());
        Assert.Equal(60, root.GetProperty("total").GetInt32());
        Assert.Equal(7, root.GetProperty("page").GetInt32());
        Assert.Equal(10, root.GetProperty("pageSize").GetInt32());
        Assert.Equal(6, root.GetProperty("pageCount").GetInt32());
    }

    /// <summary>
    /// A page size that the manager rejects gives 400 with a problem document that names the field.
    /// </summary>
    /// <param name="size">The page size.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(0)]
    [InlineData(51)]
    public async Task PageSizeOutsideTheLimitsReturnsProblem(int size)
    {
        var errors = new Dictionary<string, string[]> { ["pageSize"] = ["The page size must be between 1 and 50."] };
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).ThrowsAsync(new RequestNotValidException(errors));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?pageSize=" + size);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.True(body.RootElement.GetProperty("errors").TryGetProperty("pageSize", out _));
    }

    private static GetStoriesResult EmptyPage(int page, int pageSize, int total)
    {
        return new GetStoriesResult
        {
            Page = new StoriesPage
            {
                Stories = [],
                Total = total,
                PageCount = (total + pageSize - 1) / pageSize,
                Page = page,
                PageSize = pageSize,
                UpdatedAt = Time,
            },
        };
    }
}

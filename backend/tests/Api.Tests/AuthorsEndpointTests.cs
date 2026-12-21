using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using NewsFeed.Accessors;
using NewsFeed.Common;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the author endpoints over HTTP, with a fake accessor.
/// </summary>
public sealed class AuthorsEndpointTests : IDisposable
{
    private const string ProfileUrl = "/api/v1/authors/pg";
    private const string StoriesUrl = "/api/v1/authors/pg/stories";
    private static readonly DateTimeOffset Start = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    private readonly TestApiFactory factory = new();
    private readonly HttpClient client;

    /// <summary>
    /// Seeds the author pg and creates the client.
    /// </summary>
    public AuthorsEndpointTests()
    {
        factory.SeedAuthor(TestApiFactory.CreateAuthor("pg", Start), new StoriesSnapshot
        {
            Stories =
            [
                TestApiFactory.CreateStory(1, "First", null, "pg", Start),
                TestApiFactory.CreateStory(2, "Second", null, "pg", Start),
                TestApiFactory.CreateStory(3, "Third", "https://example.com/3", "pg", Start),
            ],
            FetchedAt = Start,
        });
        client = factory.CreateClient();
    }

    /// <inheritdoc />
    public void Dispose()
    {
        client.Dispose();
        factory.Dispose();
    }

    /// <summary>
    /// The profile answer has the fields of the contract and no list of ids.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ProfileAnswersWithTheFieldsOfTheContract()
    {
        using var response = await client.GetAsync(ProfileUrl);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(["about", "created", "id", "isStale", "karma", "submittedCount", "updatedAt"], body.EnumerateObject().Select(p => p.Name).Order().ToArray());
        Assert.Equal("pg", body.GetProperty("id").GetString());
        Assert.Equal(1500, body.GetProperty("karma").GetInt32());
        Assert.Equal("Plain text.", body.GetProperty("about").GetString());
        Assert.Equal(42, body.GetProperty("submittedCount").GetInt32());
        Assert.Equal(Start, body.GetProperty("updatedAt").GetDateTimeOffset());
        Assert.Equal(new DateTimeOffset(2007, 2, 22, 0, 0, 0, TimeSpan.Zero), body.GetProperty("created").GetDateTimeOffset());
        Assert.False(body.GetProperty("isStale").GetBoolean());
    }

    /// <summary>
    /// Both routes send the cache headers and a weak entity tag.
    /// </summary>
    /// <param name="url">The route.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(ProfileUrl)]
    [InlineData(StoriesUrl)]
    public async Task AnswersHaveTheCacheHeadersAndAWeakTag(string url)
    {
        using var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.Private);
        Assert.Equal(TimeSpan.FromSeconds(60), response.Headers.CacheControl?.MaxAge);
        Assert.Equal("Accept-Encoding", string.Join(",", response.Headers.Vary));
        Assert.True(response.Headers.ETag?.IsWeak);
    }

    /// <summary>
    /// The stories route answers a page in the order of the accessor, with the paging fields of the stories endpoint.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StoriesAnswerAPage()
    {
        using var response = await client.GetAsync(StoriesUrl + "?page=2&pageSize=2");
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(3, body.GetProperty("total").GetInt32());
        Assert.Equal(2, body.GetProperty("page").GetInt32());
        Assert.Equal(2, body.GetProperty("pageSize").GetInt32());
        Assert.Equal(2, body.GetProperty("pageCount").GetInt32());
        Assert.Equal(["Third"], body.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("title").GetString()!).ToArray());
    }

    /// <summary>
    /// The stories route gives the query that the author list needs to the accessor: the id with its case, the page, the search, a fixed sort, and no filter.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StoriesRouteBuildsTheQueryOfTheAuthorList()
    {
        using var response = await client.GetAsync("/api/v1/authors/Pg/stories?page=3&pageSize=7&search=rust&sort=newest&hasLink=true&trending=true&feed=best");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await factory.Accessor.Received(1).GetAuthorStoriesAsync(Arg.Is<GetAuthorStoriesPageCriteria>(criteria =>
            criteria.Id == "Pg"
            && criteria.Query.Page == 3
            && criteria.Query.PageSize == 7
            && criteria.Query.Search == "rust"
            && criteria.Query.Sort == StoriesSort.Rank
            && criteria.Query.Feed == FeedKind.Top
            && !criteria.Query.Trending
            && !criteria.Query.OnlyWithLink));
    }

    /// <summary>
    /// The stories route uses the page size of the stories endpoint when the query has none.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StoriesRouteUsesTheDefaultPageSize()
    {
        using var response = await client.GetAsync(StoriesUrl);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(StoriesLimits.DefaultPageSize, body.GetProperty("pageSize").GetInt32());
        Assert.Equal(1, body.GetProperty("page").GetInt32());
    }

    /// <summary>
    /// Each route passes the id with its case and the token of the request to the accessor.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task RoutesPassTheIdAndTheRequestToken()
    {
        using var profile = await client.GetAsync("/api/v1/authors/Pg");
        using var stories = await client.GetAsync("/api/v1/authors/Pg/stories");

        await factory.Accessor.Received(1).GetAuthorAsync(Arg.Is<GetAuthorProfileCriteria>(criteria => criteria.Id == "Pg" && criteria.Cancellation.CanBeCanceled));
        await factory.Accessor.Received(1).GetAuthorStoriesAsync(Arg.Is<GetAuthorStoriesPageCriteria>(criteria => criteria.Id == "Pg" && criteria.Cancellation.CanBeCanceled));
    }

    /// <summary>
    /// An id that is not allowed gives 400 with an error on the field id, and the accessor gets no call.
    /// </summary>
    /// <param name="id">The id, as the browser sends it.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("a.b")]
    [InlineData("sixteen_chars_xx")]
    [InlineData("%3Cscript%3E")]
    public async Task BadIdAnswers400(string id)
    {
        using var profile = await client.GetAsync("/api/v1/authors/" + id);
        using var stories = await client.GetAsync("/api/v1/authors/" + id + "/stories");

        foreach (var response in new[] { profile, stories })
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
            var body = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.True(body.GetProperty("errors").TryGetProperty("id", out _));
            Assert.False(response.Headers.Contains("ETag"));
        }

        await factory.Accessor.DidNotReceiveWithAnyArgs().GetAuthorAsync(default!);
        await factory.Accessor.DidNotReceiveWithAnyArgs().GetAuthorStoriesAsync(default!);
    }

    /// <summary>
    /// A page and a page size outside the limits give 400 with an error on each field.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task BadPageAnswers400()
    {
        using var response = await client.GetAsync(StoriesUrl + "?page=0&pageSize=51");
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(["page", "pageSize"], body.GetProperty("errors").EnumerateObject().Select(p => p.Name).Order().ToArray());
        await factory.Accessor.DidNotReceiveWithAnyArgs().GetAuthorStoriesAsync(default!);
    }

    /// <summary>
    /// An unknown author gives 404 problem details with no entity tag and no cache header, on both routes.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnknownAuthorAnswers404()
    {
        factory.SeedAuthor(null, null);

        using var profile = await client.GetAsync("/api/v1/authors/nobody");
        using var stories = await client.GetAsync("/api/v1/authors/nobody/stories");

        foreach (var response in new[] { profile, stories })
        {
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
            Assert.False(response.Headers.Contains("ETag"));
            Assert.False(response.Headers.Contains("Cache-Control"));
            var body = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(404, body.GetProperty("status").GetInt32());
        }
    }

    /// <summary>
    /// A failure of Hacker News gives 503 with Retry-After 5, on both routes.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SourceFailureAnswers503()
    {
        factory.Accessor.GetAuthorAsync(Arg.Any<GetAuthorProfileCriteria>()).Returns<Task<GetAuthorProfileResult>>(_ => throw new NewsFeedException("The author is not available."));
        factory.Accessor.GetAuthorStoriesAsync(Arg.Any<GetAuthorStoriesPageCriteria>()).Returns<Task<GetAuthorStoriesPageResult>>(_ => throw new NewsFeedException("The author is not available."));

        using var profile = await client.GetAsync(ProfileUrl);
        using var stories = await client.GetAsync(StoriesUrl);

        foreach (var response in new[] { profile, stories })
        {
            Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
            Assert.Equal(TimeSpan.FromSeconds(5), response.Headers.RetryAfter?.Delta);
            Assert.False(response.Headers.Contains("ETag"));
        }
    }
}

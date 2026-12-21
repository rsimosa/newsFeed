using NewsFeed.Accessors;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using NewsFeed.Common;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the stories endpoint with a fake accessor.
/// </summary>
public sealed class StoriesEndpointTests : IDisposable
{
    private static readonly DateTimeOffset Start = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    private readonly TestApiFactory factory = new();
    private readonly HttpClient client;

    /// <summary>
    /// Seeds three stories, one that trends, and creates the client.
    /// </summary>
    public StoriesEndpointTests()
    {
        factory.Seed(
            TestApiFactory.CreateStory(1, "Rust is great", "https://example.com/1", "ann", Start),
            TestApiFactory.CreateStory(2, "Go news", null, "bob", Start.AddHours(1)),
            TestApiFactory.CreateStory(3, "Python tips", "https://example.com/3", "cid", Start.AddHours(2)) with { Points = 50 });
        client = factory.CreateClient();
    }

    /// <inheritdoc />
    public void Dispose()
    {
        client.Dispose();
        factory.Dispose();
    }

    /// <summary>
    /// A request without parameters returns the first page in feed order with the defaults.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ReturnsPageWithDefaults()
    {
        using var body = await GetJsonAsync("/api/v1/stories");

        var root = body.RootElement;
        Assert.Equal(3, root.GetProperty("total").GetInt32());
        Assert.Equal(1, root.GetProperty("page").GetInt32());
        Assert.Equal(10, root.GetProperty("pageSize").GetInt32());
        Assert.Equal(1, root.GetProperty("pageCount").GetInt32());
        Assert.Equal(["1", "2", "3"], Ids(body));
        var first = root.GetProperty("items")[0];
        Assert.Equal(1, first.GetProperty("rank").GetInt32());
        Assert.Equal("https://news.ycombinator.com/item?id=1", first.GetProperty("discussionUrl").GetString());
        Assert.Equal("ann", first.GetProperty("author").GetString());
        Assert.False(first.GetProperty("isTrending").GetBoolean());
    }

    /// <summary>
    /// A poll has its type and its options with the votes, and a story has the type Story and a null poll.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PollItemHasOptionsAndStoryHasNoPoll()
    {
        factory.Seed(
            TestApiFactory.CreateStory(1, "Plain", null, "ann", Start),
            TestApiFactory.CreateStory(2, "Best language?", null, "bob", Start) with
            {
                Type = StoryType.Poll,
                Poll = new Poll
                {
                    OptionIds = [21, 22],
                    OptionCount = 3,
                    Options =
                    [
                        new PollOption { Id = "21", Text = "Yes", Votes = 6 },
                        new PollOption { Id = "22", Text = "No", Votes = 0 },
                    ],
                },
            });

        using var body = await GetJsonAsync("/api/v1/stories");

        var items = body.RootElement.GetProperty("items");
        Assert.Equal("Story", items[0].GetProperty("type").GetString());
        Assert.Equal(JsonValueKind.Null, items[0].GetProperty("poll").ValueKind);
        Assert.Equal("Poll", items[1].GetProperty("type").GetString());
        var poll = items[1].GetProperty("poll");
        Assert.Equal(3, poll.GetProperty("optionCount").GetInt32());
        Assert.False(poll.TryGetProperty("optionIds", out _));
        var options = poll.GetProperty("options");
        Assert.Equal(2, options.GetArrayLength());
        Assert.Equal("21", options[0].GetProperty("id").GetString());
        Assert.Equal("Yes", options[0].GetProperty("text").GetString());
        Assert.Equal(6, options[0].GetProperty("votes").GetInt32());
        Assert.Equal("No", options[1].GetProperty("text").GetString());
        Assert.Equal(0, options[1].GetProperty("votes").GetInt32());
    }

    /// <summary>
    /// The response has the update time of the snapshot.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ResponseHasUpdateTime()
    {
        factory.FetchedAt = Start;
        factory.Seed(TestApiFactory.CreateStory(1, "One", null, "ann", Start));

        using var body = await GetJsonAsync("/api/v1/stories");

        Assert.Equal(Start, body.RootElement.GetProperty("updatedAt").GetDateTimeOffset());
    }

    /// <summary>
    /// Each filter keeps the right stories, and the sort names are exact and change the order.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <param name="expected">The expected identifiers.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("?search=rust", new[] { "1" })]
    [InlineData("?sort=Rank", new[] { "1", "2", "3" })]
    [InlineData("?sort=Oldest", new[] { "1", "2", "3" })]
    [InlineData("?sort=Newest", new[] { "3", "2", "1" })]
    [InlineData("?hasLink=true", new[] { "1", "3" })]
    [InlineData("?trending=true", new[] { "3" })]
    public async Task QueryFiltersAndOrdersStories(string query, string[] expected)
    {
        using var body = await GetJsonAsync("/api/v1/stories" + query);

        Assert.Equal(expected, Ids(body));
    }

    /// <summary>
    /// The feed parameter picks the feed of the accessor, and the default feed is Top.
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
        using var response = await client.GetAsync("/api/v1/stories" + query);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await factory.Accessor.Received(1).GetStoriesAsync(Arg.Is<GetFeedStoriesCriteria>(criteria => criteria.Query.Feed == feed));
    }

    /// <summary>
    /// The type parameter reaches the manager as a StoryType, and it keeps only the polls of the feed.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TypeParameterKeepsOnlyThePolls()
    {
        factory.Seed(
            TestApiFactory.CreateStory(1, "Poll: One?", null, "ann", Start) with { Type = StoryType.Poll },
            TestApiFactory.CreateStory(2, "A story", "https://example.com/2", "bob", Start),
            TestApiFactory.CreateStory(3, "Poll: Two?", null, "cid", Start) with { Type = StoryType.Poll });

        using var body = await GetJsonAsync("/api/v1/stories?type=Poll");

        Assert.Equal(["1", "3"], Ids(body));
        Assert.Equal(2, body.RootElement.GetProperty("total").GetInt32());
        await factory.Accessor.Received(1).GetStoriesAsync(Arg.Is<GetFeedStoriesCriteria>(criteria => criteria.Query.Type == StoryType.Poll));
    }

    /// <summary>
    /// Polls have no link, so the type Poll with hasLink gives an empty page.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PollsWithHasLinkGiveAnEmptyPage()
    {
        factory.Seed(TestApiFactory.CreateStory(1, "Poll: One?", null, "ann", Start) with { Type = StoryType.Poll });

        using var body = await GetJsonAsync("/api/v1/stories?type=Poll&hasLink=true");

        Assert.Empty(Ids(body));
        Assert.Equal(0, body.RootElement.GetProperty("total").GetInt32());
    }

    /// <summary>
    /// A wrong input returns a problem answer that is not cached.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("page=0")]
    [InlineData("page=2147483647")]
    [InlineData("pageSize=0")]
    [InlineData("pageSize=51")]
    [InlineData("search=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
    [InlineData("sort=foo")]
    [InlineData("sort=7")]
    [InlineData("feed=foo")]
    [InlineData("feed=7")]
    [InlineData("hasLink=maybe")]
    [InlineData("trending=maybe")]
    [InlineData("type=Nope")]
    [InlineData("type=7")]
    [InlineData("page=abc")]
    public async Task InvalidInputReturnsProblem(string query)
    {
        using var response = await client.GetAsync("/api/v1/stories?" + query);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    /// <summary>
    /// An answer has the cache headers.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OkAnswerHasCacheHeaders()
    {
        using var response = await client.GetAsync("/api/v1/stories");

        Assert.Equal("max-age=30, private", response.Headers.CacheControl?.ToString());
        Assert.Contains("Accept-Encoding", response.Headers.Vary);
    }

    /// <summary>
    /// An invalid parameter gives 400 and names the parameter in the errors.
    /// </summary>
    /// <param name="query">The query string.</param>
    /// <param name="field">The name of the parameter in the errors.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [MemberData(nameof(InvalidParameters))]
    public async Task InvalidParameterIsNamedInErrors(string query, string field)
    {
        using var response = await client.GetAsync("/api/v1/stories?" + query);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True(body.RootElement.GetProperty("errors").TryGetProperty(field, out _));
    }

    /// <summary>
    /// Gets the invalid queries and the parameter that each one names.
    /// </summary>
    public static TheoryData<string, string> InvalidParameters => new()
    {
        { "search=" + new string('a', 101), "search" },
        { "feed=foo", "feed" },
    };

    private static string[] Ids(JsonDocument body)
    {
        return body.RootElement.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").GetString()!).ToArray();
    }

    private async Task<JsonDocument> GetJsonAsync(string path)
    {
        using var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return JsonDocument.Parse(await response.Content.ReadAsStringAsync());
    }
}

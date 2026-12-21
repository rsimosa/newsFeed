using System.Net;
using NewsFeed.Common;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the entity tag and the 304 answer of the author endpoints.
/// </summary>
public sealed class AuthorsETagTests : IDisposable
{
    private const string ProfileUrl = "/api/v1/authors/pg";
    private const string StoriesUrl = "/api/v1/authors/pg/stories";
    private static readonly DateTimeOffset Start = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    private readonly TestApiFactory factory = new();
    private readonly HttpClient client;

    /// <summary>
    /// Seeds the author pg and creates the client.
    /// </summary>
    public AuthorsETagTests()
    {
        Seed("pg", Start, isStale: false);
        client = factory.CreateClient();
    }

    /// <inheritdoc />
    public void Dispose()
    {
        client.Dispose();
        factory.Dispose();
    }

    /// <summary>
    /// A 200 answer has a weak entity tag of 16 hex characters, and the same request gives the same tag.
    /// </summary>
    /// <param name="url">The route.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(ProfileUrl)]
    [InlineData(StoriesUrl)]
    public async Task OkAnswerHasAStableWeakTag(string url)
    {
        var first = await TagAsync(url);
        var again = await TagAsync(url);

        Assert.Matches("^W/\"[0-9a-f]{16}\"$", first);
        Assert.Equal(first, again);
    }

    /// <summary>
    /// The tag follows the path and the query string: another author, another route, or another page gives another tag.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TagFollowsThePathAndTheQuery()
    {
        Seed("pg", Start, isStale: false);
        var tags = new[]
        {
            await TagAsync(ProfileUrl),
            await TagAsync(StoriesUrl),
            await TagAsync(StoriesUrl + "?page=2"),
            await TagAsync("/api/v1/authors/PG"),
        };

        Assert.Equal(tags.Length, tags.Distinct().Count());
    }

    /// <summary>
    /// The tag changes when the stale flag changes, and when the data is newer.
    /// </summary>
    /// <param name="url">The route.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(ProfileUrl)]
    [InlineData(StoriesUrl)]
    public async Task TagChangesWithTheStaleFlagAndTheTime(string url)
    {
        var fresh = await TagAsync(url);
        Seed("pg", Start, isStale: true);
        var stale = await TagAsync(url);
        Seed("pg", Start.AddTicks(1), isStale: false);
        var newer = await TagAsync(url);

        Assert.Equal(3, new[] { fresh, stale, newer }.Distinct().Count());
    }

    /// <summary>
    /// A matching If-None-Match gives 304 with no body, the same tag, and the cache headers.
    /// </summary>
    /// <param name="url">The route.</param>
    /// <param name="header">The value of the If-None-Match header, with the tag in place of {0}.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(ProfileUrl, "{0}")]
    [InlineData(ProfileUrl, "*")]
    [InlineData(StoriesUrl + "?page=2", "{0}")]
    [InlineData(StoriesUrl + "?page=2", "W/\"other\", {0}")]
    [InlineData(StoriesUrl + "?page=2", "*")]
    public async Task MatchingIfNoneMatchGives304(string url, string header)
    {
        var tag = await TagAsync(url);

        using var response = await GetWithAsync(url, string.Format(System.Globalization.CultureInfo.InvariantCulture, header, tag));

        Assert.Equal(HttpStatusCode.NotModified, response.StatusCode);
        Assert.Equal(string.Empty, await response.Content.ReadAsStringAsync());
        Assert.Equal(tag, response.Headers.ETag?.ToString());
        Assert.True(response.Headers.CacheControl?.Private);
        Assert.Equal(TimeSpan.FromSeconds(60), response.Headers.CacheControl?.MaxAge);
        Assert.Equal("Accept-Encoding", string.Join(",", response.Headers.Vary));
    }

    /// <summary>
    /// A tag that does not match, or the tag of another route, gives the full answer.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OtherTagGives200()
    {
        var profileTag = await TagAsync(ProfileUrl);

        using var other = await GetWithAsync(ProfileUrl, "W/\"0000000000000000\"");
        using var wrongRoute = await GetWithAsync(StoriesUrl, profileTag!);

        Assert.Equal(HttpStatusCode.OK, other.StatusCode);
        Assert.Equal(HttpStatusCode.OK, wrongRoute.StatusCode);
    }

    /// <summary>
    /// An unknown author gives 404 even when the request has If-None-Match *.
    /// </summary>
    /// <param name="url">The route.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("/api/v1/authors/nobody")]
    [InlineData("/api/v1/authors/nobody/stories")]
    public async Task UnknownAuthorIsNeverNotModified(string url)
    {
        factory.SeedAuthor(null, null);

        using var response = await GetWithAsync(url, "*");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.False(response.Headers.Contains("ETag"));
    }

    private void Seed(string id, DateTimeOffset updatedAt, bool isStale)
    {
        factory.SeedAuthor(TestApiFactory.CreateAuthor(id, updatedAt, isStale), new StoriesSnapshot
        {
            Stories = [],
            FetchedAt = updatedAt,
            IsStale = isStale,
        });
    }

    private async Task<string?> TagAsync(string url)
    {
        using var response = await client.GetAsync(url);
        return response.Headers.ETag?.ToString();
    }

    private Task<HttpResponseMessage> GetWithAsync(string url, string ifNoneMatch)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.TryAddWithoutValidation("If-None-Match", ifNoneMatch);
        return client.SendAsync(request);
    }
}

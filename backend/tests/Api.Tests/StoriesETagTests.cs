using System.Net;
using System.Net.Http.Headers;
using NewsFeed.Common;
using NewsFeed.Accessors;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the entity tag and the 304 answer of the stories endpoint.
/// </summary>
public sealed class StoriesETagTests : IDisposable
{
    private const string Url = "/api/v1/stories";
    private static readonly DateTimeOffset Start = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    private readonly TestApiFactory factory = new();
    private readonly HttpClient client;

    /// <summary>
    /// Sets up the fake accessor and creates the client.
    /// </summary>
    public StoriesETagTests()
    {
        Seed(Start, isStale: false);
        client = factory.CreateClient();
    }

    /// <inheritdoc />
    public void Dispose()
    {
        client.Dispose();
        factory.Dispose();
    }

    /// <summary>
    /// A 200 answer has a weak entity tag of 16 hex characters.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OkAnswerHasAWeakETag()
    {
        using var response = await client.GetAsync(Url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Matches("^W/\"[0-9a-f]{16}\"$", response.Headers.ETag?.ToString());
    }

    /// <summary>
    /// The same query on the same snapshot gives the same tag, and another query gives another tag.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TagFollowsTheQueryAndNotTheRequest()
    {
        var first = await TagAsync(Url + "?page=1");
        var again = await TagAsync(Url + "?page=1");
        var other = await TagAsync(Url + "?page=2");
        var none = await TagAsync(Url);

        Assert.Equal(first, again);
        Assert.NotEqual(first, other);
        Assert.NotEqual(first, none);
    }

    /// <summary>
    /// The tag changes when the snapshot is stale, and when the snapshot is newer.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TagChangesWithTheStaleFlagAndTheSnapshotTime()
    {
        var fresh = await TagAsync(Url);

        Seed(Start, isStale: true);
        var stale = await TagAsync(Url);
        Seed(Start.AddTicks(1), isStale: false);
        var newer = await TagAsync(Url);

        Assert.NotEqual(fresh, stale);
        Assert.NotEqual(fresh, newer);
        Assert.NotEqual(stale, newer);
    }

    /// <summary>
    /// A matching If-None-Match gives 304 with no body, the tag, and the cache headers.
    /// </summary>
    /// <param name="header">The value of the If-None-Match header, with the tag in place of {0}.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("{0}")]
    [InlineData("*")]
    [InlineData("W/\"other\", {0}")]
    [InlineData("{0}, W/\"other\"")]
    [InlineData("\"{1}\"")]
    public async Task MatchingIfNoneMatchGives304(string header)
    {
        var tag = await TagAsync(Url);
        var bare = tag!["W/".Length..];

        using var response = await GetWithAsync(string.Format(System.Globalization.CultureInfo.InvariantCulture, header, tag, bare.Trim('"')));

        Assert.Equal(HttpStatusCode.NotModified, response.StatusCode);
        Assert.Equal(string.Empty, await response.Content.ReadAsStringAsync());
        Assert.Equal(tag, response.Headers.ETag?.ToString());
        Assert.True(response.Headers.CacheControl?.Private);
        Assert.Equal(TimeSpan.FromSeconds(30), response.Headers.CacheControl?.MaxAge);
        Assert.Equal("Accept-Encoding", string.Join(",", response.Headers.Vary));
    }

    /// <summary>
    /// A tag that does not match gives the full answer.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OtherIfNoneMatchGives200()
    {
        using var response = await GetWithAsync("W/\"0000000000000000\"");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("\"total\"", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
    }

    /// <summary>
    /// A tag of another query does not match.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TagOfAnotherQueryGives200()
    {
        var tag = await TagAsync(Url + "?page=2");

        using var response = await GetWithAsync(tag!);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    /// <summary>
    /// With the session required and no cookie, a matching tag still gives 403.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SessionCheckAppliesBeforeTheTag()
    {
        using var guarded = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Session:Required", "true");
            builder.UseSetting("Session:SigningKey", "a-test-signing-key-with-32-chars!!");
            builder.UseSetting("HumanVerification:SiteKey", "the-site");
            builder.UseSetting("HumanVerification:SecretKey", "the-secret");
        }).CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, Url);
        request.Headers.IfNoneMatch.Add(EntityTagHeaderValue.Any);

        using var response = await guarded.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private void Seed(DateTimeOffset updatedAt, bool isStale)
    {
        factory.SeedSnapshot(new StoriesSnapshot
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

    private Task<HttpResponseMessage> GetWithAsync(string ifNoneMatch)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, Url);
        request.Headers.TryAddWithoutValidation("If-None-Match", ifNoneMatch);
        return client.SendAsync(request);
    }
}

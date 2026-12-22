using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for reading the story lists through the stories accessor.
/// </summary>
public class StoriesAccessorListTests
{
    /// <summary>
    /// The feed has the stories in list order and no request carries an ETag header.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedReturnsStoriesInListOrderWithoutETagHeaders()
    {
        var handler = FakeHttpMessageHandler.Feed("[3,2,1]");

        var snapshot = await AccessorHost.LoadAsync(handler);

        Assert.Equal(["3", "2", "1"], snapshot.Stories.Select(story => story.Id));
        Assert.All(handler.Requests, request => Assert.False(request.Headers.Contains("X-Firebase-ETag") || request.Headers.Contains("If-None-Match")));
    }

    /// <summary>
    /// Each feed goes to its own list path.
    /// </summary>
    /// <param name="feed">The feed.</param>
    /// <param name="path">The expected path.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(FeedKind.Top, "/v0/topstories.json")]
    [InlineData(FeedKind.New, "/v0/newstories.json")]
    [InlineData(FeedKind.Best, "/v0/beststories.json")]
    [InlineData(FeedKind.Ask, "/v0/askstories.json")]
    [InlineData(FeedKind.Show, "/v0/showstories.json")]
    [InlineData(FeedKind.Job, "/v0/jobstories.json")]
    public async Task EachFeedGoesToItsOwnListPath(FeedKind feed, string path)
    {
        var handler = FakeHttpMessageHandler.Feed("[]");

        await AccessorHost.LoadAsync(handler, feed: feed);

        var request = handler.Requests[0];
        Assert.EndsWith(path, request.RequestUri?.AbsolutePath, StringComparison.Ordinal);
    }

    /// <summary>
    /// An empty list gives an empty feed and no error.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task EmptyListGivesEmptyFeed()
    {
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[]"));

        Assert.Empty(snapshot.Stories);
    }

    /// <summary>
    /// A list body that is too large, not valid JSON, or null throws, and the exception holds the reason.
    /// </summary>
    /// <param name="body">The JSON body of the list.</param>
    /// <param name="maxBytes">The limit of the list in bytes, or null for the default.</param>
    /// <param name="innerMessage">The expected message of the inner exception.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("[1,2,3,4,5,6,7,8,9]", "10", "The answer is larger than 10 bytes.")]
    [InlineData("[1,2", null, "The answer is not valid JSON.")]
    [InlineData("null", null, "The story list is empty.")]
    public async Task BadListThrowsUnavailable(string body, string? maxBytes, string innerMessage)
    {
        var settings = new Dictionary<string, string?>();
        if (maxBytes is not null)
        {
            settings["Stories:MaxListBytes"] = maxBytes;
        }

        using var host = new AccessorHost(FakeHttpMessageHandler.Json(body), settings);

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetSnapshotAsync(FeedKind.Top));

        Assert.Equal("The stories are not available.", error.Message);
        var inner = Assert.IsType<NewsFeedException>(error.InnerException);
        Assert.Equal(innerMessage, inner.Message);
    }

    /// <summary>
    /// A feed that Hacker News does not have throws, and the exception is not wrapped.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnknownFeedThrows()
    {
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[1]"));

        var exception = await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => host.Accessor.GetSnapshotAsync((FeedKind)99));

        Assert.StartsWith("Hacker News has no such feed.", exception.Message);
    }

    /// <summary>
    /// A list body as large as the limit is accepted.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ListAsLargeAsTheLimitIsAccepted()
    {
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[1,2,3,4,5,6,7]"), new() { ["Stories:MaxListBytes"] = "15" });

        Assert.Equal(7, snapshot.Stories.Count);
    }
}

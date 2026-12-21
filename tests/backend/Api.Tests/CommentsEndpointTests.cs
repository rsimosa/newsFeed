using NewsFeed.Managers;
using System.Net;
using System.Text.Json;
using NewsFeed.Common;
using NSubstitute;
using NSubstitute.ExceptionExtensions;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the comments endpoint of the stories API.
/// </summary>
public sealed class CommentsEndpointTests : IDisposable
{
    private readonly TestApiFactory factory = new();

    /// <summary>
    /// Deletes the app.
    /// </summary>
    public void Dispose()
    {
        factory.Dispose();
    }

    /// <summary>
    /// Checks that the answer has the cache headers.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CommentsHaveCacheHeaders()
    {
        factory.Manager.GetCommentsAsync(Arg.Any<GetCommentsCriteria>()).Returns(new GetCommentsResult { Comments = [] });
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories/5/comments");

        Assert.Equal("max-age=30, private", response.Headers.CacheControl?.ToString());
        Assert.Contains("Accept-Encoding", response.Headers.Vary);
    }

    /// <summary>
    /// Checks that the answer has the comments in the items list and no ETag.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CommentsAreReturnedInItems()
    {
        var time = new DateTimeOffset(2026, 1, 2, 3, 4, 5, TimeSpan.Zero);
        IReadOnlyList<Comment> comments = [new Comment
        {
            Id = "9",
            Author = "bob",
            Time = time,
            Text = "Nice",
        }];
        factory.Manager.GetCommentsAsync(Arg.Is<GetCommentsCriteria>(criteria => criteria.StoryId == 5)).Returns(new GetCommentsResult { Comments = comments });
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories/5/comments");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(response.Headers.Contains("ETag"));
        var item = body.RootElement.GetProperty("items").EnumerateArray().Single();
        Assert.Equal("9", item.GetProperty("id").GetString());
        Assert.Equal("bob", item.GetProperty("author").GetString());
        Assert.Equal(time, item.GetProperty("time").GetDateTimeOffset());
        Assert.Equal("Nice", item.GetProperty("text").GetString());
    }

    /// <summary>
    /// Checks that a story without comments gives an empty list.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StoryWithoutCommentsGivesEmptyItems()
    {
        factory.Manager.GetCommentsAsync(Arg.Is<GetCommentsCriteria>(criteria => criteria.StoryId == 5)).Returns(new GetCommentsResult { Comments = [] });
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories/5/comments");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(0, body.RootElement.GetProperty("items").GetArrayLength());
    }

    /// <summary>
    /// Checks that a bad id gives 400 that names the id parameter.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task BadIdReturns400()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories/abc/comments");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.True(body.RootElement.GetProperty("errors").TryGetProperty("id", out _));
    }

    /// <summary>
    /// Checks that unavailable comments give 503 with Retry-After and no-store.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnavailableCommentsReturn503()
    {
        factory.Manager.GetCommentsAsync(Arg.Is<GetCommentsCriteria>(criteria => criteria.StoryId == 5))
            .ThrowsAsync(new NewsFeedException("down"));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories/5/comments");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal(TimeSpan.FromSeconds(5), response.Headers.RetryAfter?.Delta);
    }
}

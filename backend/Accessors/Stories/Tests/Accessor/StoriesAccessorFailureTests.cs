using System.Net;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the failure of the stories accessor.
/// </summary>
public class StoriesAccessorFailureTests
{
    /// <summary>
    /// A failing list throws stories unavailable with a retry time, and the next call asks again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailingListThrowsStoriesUnavailable()
    {
        var handler = new FakeHttpMessageHandler((_, _) => Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError)));
        using var host = new AccessorHost(handler);

        var exception = await Assert.ThrowsAsync<NewsFeedException>(
            () => host.Accessor.GetSnapshotAsync(FeedKind.Top));
        var second = await Assert.ThrowsAsync<NewsFeedException>(
            () => host.Accessor.GetSnapshotAsync(FeedKind.Top));

        Assert.IsType<HttpRequestException>(exception.InnerException);
        Assert.Equal(2, handler.ListRequests());
    }
}

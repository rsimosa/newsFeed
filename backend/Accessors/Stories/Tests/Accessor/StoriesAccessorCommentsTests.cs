using System.Net;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the errors of the comments of the stories accessor.
/// </summary>
public class StoriesAccessorCommentsTests
{
    /// <summary>
    /// A story that fails to load, whether by a bad body or an HTTP error, gives a comments unavailable error that holds the reason.
    /// </summary>
    /// <param name="status">The status code of the answer.</param>
    /// <param name="body">The body of the answer.</param>
    /// <param name="innerType">The expected type of the inner exception.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(HttpStatusCode.OK, "{", typeof(NewsFeedException))]
    [InlineData(HttpStatusCode.NotFound, "", typeof(HttpRequestException))]
    [InlineData(HttpStatusCode.InternalServerError, "", typeof(HttpRequestException))]
    public async Task FailedStoryGivesUnavailableError(HttpStatusCode status, string body, Type innerType)
    {
        var handler = new FakeHttpMessageHandler((_, _) => Task.FromResult(FakeHttpMessageHandler.Reply(status, body)));
        using var host = new AccessorHost(handler);

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = 7,
            Limit = 3,
        }));

        Assert.Equal("The comments are not available.", error.Message);
        Assert.IsType(innerType, error.InnerException);
    }
}

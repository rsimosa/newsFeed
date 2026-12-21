using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the stub of the Stories accessor.
/// </summary>
public class StoriesAccessorStubTests
{
    /// <summary>
    /// The comments method of the stub throws until a later task implements it.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CommentsMethodThrowsNotImplemented()
    {
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[]"));
        var comments = new GetStoryCommentsCriteria { StoryId = 1, Limit = 1 };

        await Assert.ThrowsAsync<NotImplementedException>(() => host.Accessor.GetCommentsAsync(comments));
    }
}

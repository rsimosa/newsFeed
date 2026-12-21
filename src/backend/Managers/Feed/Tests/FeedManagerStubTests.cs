using NewsFeed.Common;

namespace NewsFeed.Managers.Tests;

/// <summary>
/// Tests for the stub of the Feed manager.
/// </summary>
public class FeedManagerStubTests : FeedManagerTestBase
{
    /// <summary>
    /// The comments method of the stub throws until a later task implements it.
    /// </summary>
    [Fact]
    public async Task GetCommentsThrowsNotImplemented()
    {
        var manager = CreateManager();
        var comments = new GetCommentsCriteria { StoryId = 1 };

        await Assert.ThrowsAsync<NotImplementedException>(() => manager.GetCommentsAsync(comments));
    }
}

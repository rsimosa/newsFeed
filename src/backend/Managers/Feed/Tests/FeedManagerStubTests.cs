using NewsFeed.Common;

namespace NewsFeed.Managers.Tests;

/// <summary>
/// Tests for the stub of the Feed manager.
/// </summary>
public class FeedManagerStubTests
{
    /// <summary>
    /// Each method of the stub throws until a later task implements it.
    /// </summary>
    [Fact]
    public async Task EachMethodThrowsNotImplemented()
    {
        var manager = new FeedManager();
        var stories = new GetStoriesCriteria
        {
            Query = new StoriesQuery
            {
                Feed = FeedKind.Top,
                Trending = false,
                Page = 1,
                PageSize = 1,
                Sort = StoriesSort.Rank,
                OnlyWithLink = false,
            },
        };
        var comments = new GetCommentsCriteria { StoryId = 1 };

        await Assert.ThrowsAsync<NotImplementedException>(() => manager.GetStoriesAsync(stories));
        await Assert.ThrowsAsync<NotImplementedException>(() => manager.GetCommentsAsync(comments));
    }
}

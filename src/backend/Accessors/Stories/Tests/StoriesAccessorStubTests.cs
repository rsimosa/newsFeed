using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the stub of the Stories accessor.
/// </summary>
public class StoriesAccessorStubTests
{
    /// <summary>
    /// Each method of the stub throws until a later task implements it.
    /// </summary>
    [Fact]
    public async Task EachMethodThrowsNotImplemented()
    {
        var accessor = new StoriesAccessor();
        var stories = new GetFeedStoriesCriteria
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
        var comments = new GetStoryCommentsCriteria { StoryId = 1, Limit = 1 };

        await Assert.ThrowsAsync<NotImplementedException>(() => accessor.GetStoriesAsync(stories));
        await Assert.ThrowsAsync<NotImplementedException>(() => accessor.GetCommentsAsync(comments));
    }
}

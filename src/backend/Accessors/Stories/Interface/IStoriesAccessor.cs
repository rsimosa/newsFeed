using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// The source of the stories of a feed for the layers above.
/// </summary>
public interface IStoriesAccessor
{
    /// <summary>
    /// Gets one page of the stories of a feed.
    /// </summary>
    /// <param name="criteria">The query and the token that cancels the wait of this caller.</param>
    /// <returns>The page.</returns>
    /// <exception cref="NewsFeedException">The source did not answer.</exception>
    Task<GetFeedStoriesResult> GetStoriesAsync(GetFeedStoriesCriteria criteria);

    /// <summary>
    /// Gets the first comments of a story.
    /// </summary>
    /// <param name="criteria">The story, the largest number of comments, and the token that cancels the requests.</param>
    /// <returns>The comments in ranked order. The list is empty when the story has none.</returns>
    /// <exception cref="NewsFeedException">The source did not answer.</exception>
    Task<GetStoryCommentsResult> GetCommentsAsync(GetStoryCommentsCriteria criteria);

    /// <summary>
    /// Loads every feed into the cache, at the same time. A feed that fails is logged and the next feed still loads.
    /// </summary>
    /// <param name="cancellationToken">The token that stops the warm-up.</param>
    /// <returns>A task that ends when every feed was tried.</returns>
    Task WarmUpAsync(CancellationToken cancellationToken);
}

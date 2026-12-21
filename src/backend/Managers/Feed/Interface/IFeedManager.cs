using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// Answers the queries about the stories of the Hacker News feeds, and the comments of a story.
/// </summary>
public interface IFeedManager
{
    /// <summary>
    /// Gets one page of the stories that match a query.
    /// </summary>
    /// <param name="criteria">The query and the token that cancels the request.</param>
    /// <returns>The page.</returns>
    Task<GetStoriesResult> GetStoriesAsync(GetStoriesCriteria criteria);

    /// <summary>
    /// Gets the first comments of a story.
    /// </summary>
    /// <param name="criteria">The story and the token that cancels the request.</param>
    /// <returns>At most <see cref="StoriesLimits.CommentLimit"/> comments in ranked order.</returns>
    /// <exception cref="NewsFeedException">The source did not answer.</exception>
    Task<GetCommentsResult> GetCommentsAsync(GetCommentsCriteria criteria);
}

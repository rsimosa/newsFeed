using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// Answers the queries about the stories of the Hacker News feeds, the comments of a story, and the authors.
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

    /// <summary>
    /// Gets the profile of an author.
    /// </summary>
    /// <param name="criteria">The user name and the token that cancels the request.</param>
    /// <returns>The profile. It holds no profile when Hacker News does not know the author.</returns>
    /// <exception cref="RequestNotValidException">The user name is not valid.</exception>
    /// <exception cref="NewsFeedException">The source did not answer.</exception>
    Task<GetAuthorResult> GetAuthorAsync(GetAuthorCriteria criteria);

    /// <summary>
    /// Gets one page of the stories among the newest items of an author, newest first.
    /// </summary>
    /// <param name="criteria">The user name, the query, and the token that cancels the request.</param>
    /// <returns>The page. It holds no page when Hacker News does not know the author.</returns>
    /// <exception cref="RequestNotValidException">The user name or the query is not valid.</exception>
    /// <exception cref="NewsFeedException">The source did not answer.</exception>
    Task<GetAuthorStoriesResult> GetAuthorStoriesAsync(GetAuthorStoriesCriteria criteria);

    /// <summary>
    /// Loads every feed into the cache, at the same time. A feed that fails is logged and the next feed still loads.
    /// </summary>
    /// <param name="cancellationToken">The token that stops the warm-up.</param>
    /// <returns>A task that ends when every feed was tried.</returns>
    Task WarmUpAsync(CancellationToken cancellationToken);
}

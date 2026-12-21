using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// The answer to a request for one page of the stories of an author.
/// </summary>
public sealed record GetAuthorStoriesResult
{
    /// <summary>
    /// The page, or null when Hacker News does not know the author.
    /// </summary>
    public required StoriesPage? Page { get; init; }
}

using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// The answer to a request for one page of stories.
/// </summary>
public sealed record GetStoriesResult
{
    /// <summary>
    /// The page.
    /// </summary>
    public required StoriesPage Page { get; init; }
}

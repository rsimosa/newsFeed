using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// The answer to a request for one page of the stories of a feed.
/// </summary>
public sealed record GetFeedStoriesResult
{
    /// <summary>
    /// The page.
    /// </summary>
    public required StoriesPage Page { get; init; }
}

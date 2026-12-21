using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// The input of a request for one page of the stories of a feed.
/// </summary>
public sealed record GetFeedStoriesCriteria : CriteriaBase
{
    /// <summary>
    /// The query that picks the feed and the page.
    /// </summary>
    public required StoriesQuery Query { get; init; }
}

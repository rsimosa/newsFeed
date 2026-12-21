using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// The input of a request for one page of the stories of an author.
/// </summary>
public sealed record GetAuthorStoriesPageCriteria : CriteriaBase
{
    /// <summary>
    /// The user name of the author. The case counts.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// The query that picks the page and the search. The accessor ignores the feed, the trending filter, the link filter, and the sort.
    /// </summary>
    public required StoriesQuery Query { get; init; }
}

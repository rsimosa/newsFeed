using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// The input of a request for one page of the stories of an author.
/// </summary>
public sealed record GetAuthorStoriesCriteria : CriteriaBase
{
    /// <summary>
    /// The user name of the author, for example pg. The case counts.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// The query that picks the page and the search.
    /// </summary>
    public required StoriesQuery Query { get; init; }
}

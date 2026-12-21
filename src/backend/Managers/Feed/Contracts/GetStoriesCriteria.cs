using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// The input of a request for one page of stories.
/// </summary>
public sealed record GetStoriesCriteria : CriteriaBase
{
    /// <summary>
    /// The query.
    /// </summary>
    public required StoriesQuery Query { get; init; }
}

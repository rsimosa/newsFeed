using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// The input of a request for the profile of an author.
/// </summary>
public sealed record GetAuthorProfileCriteria : CriteriaBase
{
    /// <summary>
    /// The user name of the author. The case counts.
    /// </summary>
    public required string Id { get; init; }
}

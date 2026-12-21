using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// The input of a request for the profile of an author.
/// </summary>
public sealed record GetAuthorCriteria : CriteriaBase
{
    /// <summary>
    /// The user name of the author, for example pg. The case counts.
    /// </summary>
    public required string Id { get; init; }
}

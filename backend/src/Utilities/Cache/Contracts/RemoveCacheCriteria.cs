using NewsFeed.Common;

namespace NewsFeed.Utilities;

/// <summary>
/// The input of the removal of a kept result.
/// </summary>
public sealed record RemoveCacheCriteria : CriteriaBase
{
    /// <summary>
    /// The key.
    /// </summary>
    public required string Key { get; init; }
}

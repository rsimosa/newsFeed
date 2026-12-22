using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// The answer to a request for the profile of an author.
/// </summary>
public sealed record GetAuthorProfileResult
{
    /// <summary>
    /// The profile, or null when Hacker News does not know the author.
    /// </summary>
    public required AuthorProfile? Profile { get; init; }
}

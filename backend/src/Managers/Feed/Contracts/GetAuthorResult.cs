using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// The answer to a request for the profile of an author.
/// </summary>
public sealed record GetAuthorResult
{
    /// <summary>
    /// The profile, or null when Hacker News does not know the author.
    /// </summary>
    public required AuthorProfile? Profile { get; init; }
}

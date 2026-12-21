using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// The answer to a request for the comments of a story.
/// </summary>
public sealed record GetCommentsResult
{
    /// <summary>
    /// The comments in ranked order. The list is empty when the story has none.
    /// </summary>
    public required IReadOnlyList<Comment> Comments { get; init; }
}

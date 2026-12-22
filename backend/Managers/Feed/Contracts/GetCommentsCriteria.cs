using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// The input of a request for the comments of a story.
/// </summary>
public sealed record GetCommentsCriteria : CriteriaBase
{
    /// <summary>
    /// The identifier of the story, for example 123.
    /// </summary>
    public required long StoryId { get; init; }
}

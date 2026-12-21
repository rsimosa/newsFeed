using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// The input of a request for the comments of a story.
/// </summary>
public sealed record GetStoryCommentsCriteria : CriteriaBase
{
    /// <summary>
    /// The item number of the story.
    /// </summary>
    public required long StoryId { get; init; }

    /// <summary>
    /// The largest number of comments.
    /// </summary>
    public required int Limit { get; init; }
}

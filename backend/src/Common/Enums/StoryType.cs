namespace NewsFeed.Common;

/// <summary>
/// The Hacker News type of a story.
/// </summary>
public enum StoryType
{
    /// <summary>
    /// A normal story.
    /// </summary>
    Story,

    /// <summary>
    /// A job post.
    /// </summary>
    Job,

    /// <summary>
    /// A poll with options.
    /// </summary>
    Poll,
}

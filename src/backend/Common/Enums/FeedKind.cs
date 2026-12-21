namespace NewsFeed.Common;

/// <summary>
/// A list of stories that Hacker News publishes.
/// </summary>
public enum FeedKind
{
    /// <summary>
    /// The top stories of Hacker News.
    /// </summary>
    Top,

    /// <summary>
    /// The newest stories of Hacker News.
    /// </summary>
    New,

    /// <summary>
    /// The best stories of Hacker News.
    /// </summary>
    Best,

    /// <summary>
    /// The Ask HN stories of Hacker News.
    /// </summary>
    Ask,

    /// <summary>
    /// The Show HN stories of Hacker News.
    /// </summary>
    Show,

    /// <summary>
    /// The job posts of Hacker News.
    /// </summary>
    Job,
}

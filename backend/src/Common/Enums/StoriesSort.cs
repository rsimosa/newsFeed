namespace NewsFeed.Common;

/// <summary>
/// The order of the stories in a page.
/// </summary>
public enum StoriesSort
{
    /// <summary>
    /// The order of the feed.
    /// </summary>
    Rank,

    /// <summary>
    /// The newest story first.
    /// </summary>
    Newest,

    /// <summary>
    /// The oldest story first.
    /// </summary>
    Oldest,

    /// <summary>
    /// The story with the most points first.
    /// </summary>
    Points,

    /// <summary>
    /// The story with the most comments first.
    /// </summary>
    Comments,
}

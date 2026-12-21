namespace NewsFeed.Accessors;

/// <summary>
/// The settings of the stories accessor.
/// </summary>
public class StoriesOptions
{
    /// <summary>
    /// The name of the configuration section.
    /// </summary>
    public const string ConfigName = "Stories";

    /// <summary>
    /// The address that the id of an item follows to make the link to its discussion. It must be an absolute HTTPS URL.
    /// </summary>
    public string DiscussionUrlPrefix { get; set; } = string.Empty;

    /// <summary>
    /// The time for which the cache keeps the stories of a feed before it loads them again.
    /// </summary>
    public TimeSpan FreshFor { get; set; } = TimeSpan.FromMinutes(5);

    /// <summary>
    /// The largest number of stories that the cache of one feed holds.
    /// </summary>
    public int MaxStories { get; set; } = 500;

    /// <summary>
    /// The largest number of item requests that run at the same time.
    /// </summary>
    public int MaxConcurrency { get; set; } = 8;

    /// <summary>
    /// The longest title in characters. A longer title is cut.
    /// </summary>
    public int MaxTitleLength { get; set; } = 300;

    /// <summary>
    /// The longest story URL in characters. A longer URL is dropped.
    /// </summary>
    public int MaxUrlLength { get; set; } = 2048;

    /// <summary>
    /// The largest answer for a story list in bytes.
    /// </summary>
    public int MaxListBytes { get; set; } = 65536;

    /// <summary>
    /// The largest answer for one item in bytes.
    /// </summary>
    public int MaxItemBytes { get; set; } = 262144;

    /// <summary>
    /// The number of the newest items of an author that the accessor reads to find the stories of the author.
    /// </summary>
    public int MaxAuthorItems { get; set; } = 100;

    /// <summary>
    /// The largest answer for one user in bytes.
    /// </summary>
    public int MaxUserBytes { get; set; } = 2097152;
}

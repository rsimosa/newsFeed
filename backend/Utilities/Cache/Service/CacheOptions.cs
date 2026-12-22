namespace NewsFeed.Utilities;

/// <summary>
/// The settings of the cache.
/// </summary>
public class CacheOptions
{
    /// <summary>
    /// The name of the configuration section.
    /// </summary>
    public const string ConfigName = "Cache";

    /// <summary>
    /// The most entries that the cache keeps. It must be above zero.
    /// </summary>
    public int MaxEntries { get; set; }
}

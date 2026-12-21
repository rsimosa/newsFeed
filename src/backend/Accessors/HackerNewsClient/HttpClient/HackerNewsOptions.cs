namespace NewsFeed.Accessors;

/// <summary>
/// The settings of the news feed client.
/// </summary>
public class HackerNewsOptions
{
    /// <summary>
    /// The name of the configuration section.
    /// </summary>
    public const string ConfigName = "HackerNews";

    /// <summary>
    /// The base address of the API. It must be an absolute HTTPS URL. HTTP is allowed only for a loopback host such as the fake server of the end-to-end tests.
    /// </summary>
    public string BaseUrl { get; set; } = string.Empty;
}

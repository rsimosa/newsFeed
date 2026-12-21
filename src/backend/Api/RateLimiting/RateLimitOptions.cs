namespace NewsFeed.Api.RateLimiting;

/// <summary>
/// The settings of the rate limiter.
/// </summary>
public class RateLimitOptions
{
    /// <summary>
    /// The name of the configuration section.
    /// </summary>
    public const string ConfigName = "RateLimit";

    /// <summary>
    /// The requests each minute that one client may send to the API.
    /// </summary>
    public int PermitPerMinute { get; set; } = 60;

    /// <summary>
    /// The requests each minute that one client may send for static files and pages.
    /// </summary>
    public int StaticPermitPerMinute { get; set; } = 300;
}

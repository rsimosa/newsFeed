namespace NewsFeed.Api.Contracts;

/// <summary>
/// The answer of GET /api/v1/session.
/// </summary>
public sealed record SessionResponse
{
    /// <summary>
    /// True when the stories endpoints need a session.
    /// </summary>
    public required bool Required { get; init; }

    /// <summary>
    /// The public key of the widget. Empty when no session is required.
    /// </summary>
    public required string SiteKey { get; init; }

    /// <summary>
    /// The address of the widget script. Empty when no session is required.
    /// </summary>
    public required string ScriptUrl { get; init; }

    /// <summary>
    /// True when the browser has a valid session or needs none.
    /// </summary>
    public required bool Active { get; init; }
}

namespace NewsFeed.Api.Contracts;

/// <summary>
/// The body of POST /api/v1/session.
/// </summary>
public sealed record SessionRequest
{
    /// <summary>
    /// The token that the widget gave to the browser.
    /// </summary>
    public string? ChallengeToken { get; init; }
}

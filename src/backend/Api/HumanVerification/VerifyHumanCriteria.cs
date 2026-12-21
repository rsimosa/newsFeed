using NewsFeed.Common;

namespace NewsFeed.Api.HumanVerification;

/// <summary>
/// The input of a human check.
/// </summary>
public sealed record VerifyHumanCriteria : CriteriaBase
{
    /// <summary>
    /// The token that the widget gave to the browser.
    /// </summary>
    public string? ChallengeToken { get; init; }

    /// <summary>
    /// The address of the browser, or null when it is not known.
    /// </summary>
    public string? RemoteIp { get; init; }
}

using System.Text.Json.Serialization;

namespace NewsFeed.Api.HumanVerification;

/// <summary>
/// The answer of siteverify.
/// </summary>
public sealed record TurnstileResponse
{
    /// <summary>
    /// True when the token is valid and was not used before.
    /// </summary>
    public required bool Success { get; init; }

    /// <summary>
    /// The codes of the reasons when the check failed, for example timeout-or-duplicate.
    /// </summary>
    [JsonPropertyName("error-codes")]
    public string[]? ErrorCodes { get; init; }
}

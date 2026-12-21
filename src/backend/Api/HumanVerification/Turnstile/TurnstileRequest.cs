using System.Text.Json.Serialization;

namespace NewsFeed.Api.HumanVerification;

/// <summary>
/// The body of a siteverify request.
/// </summary>
public sealed record TurnstileRequest
{
    /// <summary>
    /// The secret key of the site.
    /// </summary>
    public required string Secret { get; init; }

    /// <summary>
    /// The token that the widget gave to the browser.
    /// </summary>
    public required string Response { get; init; }

    /// <summary>
    /// The address of the browser, or null when it is not known.
    /// </summary>
    [JsonPropertyName("remoteip")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? RemoteIp { get; init; }
}

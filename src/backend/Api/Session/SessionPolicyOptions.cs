namespace NewsFeed.Api.Session;

/// <summary>
/// The settings of the session that a browser opens after the human check.
/// </summary>
public class SessionPolicyOptions
{
    /// <summary>
    /// The least length of the signing key.
    /// </summary>
    public const int MinSigningKeyLength = 32;

    /// <summary>
    /// The name of the configuration section.
    /// </summary>
    public const string ConfigName = "Session";

    /// <summary>
    /// True when the stories endpoints need a session. False lets every request through, for local work and tests.
    /// </summary>
    public bool Required { get; set; }

    /// <summary>
    /// How long a session stays valid after its last renewal.
    /// </summary>
    public TimeSpan Lifetime { get; set; } = TimeSpan.FromHours(24);

    /// <summary>
    /// How long after its start a session ends, however often it is renewed.
    /// </summary>
    public TimeSpan AbsoluteLifetime { get; set; } = TimeSpan.FromDays(7);

    /// <summary>
    /// The secret that signs the session cookie. Every instance must have the same value. A new value ends all sessions.
    /// </summary>
    public string SigningKey { get; set; } = string.Empty;
}

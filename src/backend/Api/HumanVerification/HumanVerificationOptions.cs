namespace NewsFeed.Api.HumanVerification;

/// <summary>
/// The settings of the service that checks that a browser is used by a person.
/// </summary>
public class HumanVerificationOptions
{
    /// <summary>
    /// The name of the configuration section.
    /// </summary>
    public const string ConfigName = "HumanVerification";

    /// <summary>
    /// The public key of the widget. The browser gets it from the session endpoint.
    /// </summary>
    public string SiteKey { get; set; } = string.Empty;

    /// <summary>
    /// The secret key that the app sends with the check. It comes from the release pipeline and never from a file in the repository.
    /// </summary>
    public string SecretKey { get; set; } = string.Empty;

    /// <summary>
    /// The base address of the verification service. It must be an absolute HTTPS URL. HTTP is allowed only for a loopback host.
    /// </summary>
    public string VerifyUrl { get; set; } = string.Empty;

    /// <summary>
    /// The address of the widget script. The browser gets it from the session endpoint. It must be an absolute HTTPS URL.
    /// </summary>
    public string ScriptUrl { get; set; } = string.Empty;
}

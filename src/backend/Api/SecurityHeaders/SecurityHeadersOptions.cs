namespace NewsFeed.Api.SecurityHeaders;

/// <summary>
/// The settings of the security headers.
/// </summary>
public class SecurityHeadersOptions
{
    /// <summary>
    /// The name of the configuration section.
    /// </summary>
    public const string ConfigName = "SecurityHeaders";

    /// <summary>
    /// The value of the Content-Security-Policy header.
    /// </summary>
    public string ContentSecurityPolicy { get; set; } = string.Empty;

    /// <summary>
    /// The value of the Referrer-Policy header.
    /// </summary>
    public string ReferrerPolicy { get; set; } = "strict-origin-when-cross-origin";

    /// <summary>
    /// The value of the Permissions-Policy header.
    /// </summary>
    public string PermissionsPolicy { get; set; } = "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()";

    /// <summary>
    /// The max-age of the Strict-Transport-Security header, in seconds.
    /// </summary>
    public int HstsMaxAgeSeconds { get; set; } = 31536000;
}

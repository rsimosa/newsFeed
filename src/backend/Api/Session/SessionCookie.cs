using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api.Session;

/// <summary>
/// Signs, reads and renews the session cookie. The cookie holds the issue time, the expiry time and an HMAC of them, made with the key in <see cref="SessionPolicyOptions.SigningKey"/>.
/// All instances share the key. A new key ends all sessions, and the browsers earn a new one. When the session is not required and no key is set, the key is random.
/// </summary>
/// <param name="options">The settings of the session.</param>
/// <param name="time">The clock.</param>
public sealed class SessionCookie(IOptions<SessionPolicyOptions> options, TimeProvider time)
{
    /// <summary>
    /// The name of the session cookie.
    /// </summary>
    public const string CookieName = "nf_session";
    private const string CookiePath = "/api";
    private const int KeyBytes = 32;
    private const char Separator = '.';
    private readonly byte[] key = KeyFrom(options.Value.SigningKey);

    /// <summary>
    /// Tells whether a request may read the stories.
    /// </summary>
    /// <param name="httpContext">The request context.</param>
    /// <returns>True when no session is required or the request has a valid session cookie.</returns>
    public bool IsValid(HttpContext httpContext)
    {
        if (!options.Value.Required)
        {
            return true;
        }

        return TryRead(httpContext.Request.Cookies[CookieName], out _, out _);
    }

    /// <summary>
    /// Extends the session cookie of a request that has an active session, when less than half of the lifetime is left and the absolute lifetime has not ended.
    /// </summary>
    /// <param name="httpContext">The request context.</param>
    public void Renew(HttpContext httpContext)
    {
        var settings = options.Value;
        if (!settings.Required || !TryRead(httpContext.Request.Cookies[CookieName], out var issuedAt, out var expires))
        {
            return;
        }

        var now = time.GetUtcNow().ToUnixTimeSeconds();
        if (expires - now >= settings.Lifetime.TotalSeconds / 2)
        {
            return;
        }

        var renewed = Math.Min(now + (long)settings.Lifetime.TotalSeconds, issuedAt + (long)settings.AbsoluteLifetime.TotalSeconds);
        if (renewed > expires)
        {
            Issue(httpContext, issuedAt, renewed);
        }
    }

    /// <summary>
    /// Adds a new session cookie to the response.
    /// </summary>
    /// <param name="httpContext">The request context.</param>
    public void Open(HttpContext httpContext)
    {
        var now = time.GetUtcNow().ToUnixTimeSeconds();
        Issue(httpContext, now, now + (long)options.Value.Lifetime.TotalSeconds);
    }

    private static byte[] KeyFrom(string signingKey)
    {
        return string.IsNullOrEmpty(signingKey) ? RandomNumberGenerator.GetBytes(KeyBytes) : Encoding.UTF8.GetBytes(signingKey);
    }

    private void Issue(HttpContext httpContext, long issuedAt, long expires)
    {
        var payload = issuedAt.ToString(CultureInfo.InvariantCulture) + Separator + expires.ToString(CultureInfo.InvariantCulture);
        httpContext.Response.Cookies.Append(CookieName, payload + Separator + Convert.ToHexString(Sign(payload)), new CookieOptions
        {
            HttpOnly = true,
            Secure = httpContext.Request.IsHttps,
            SameSite = SameSiteMode.Strict,
            MaxAge = TimeSpan.FromSeconds(expires - time.GetUtcNow().ToUnixTimeSeconds()),
            Path = CookiePath,
        });
    }

    private static bool TryReadHex(string hex, out byte[] bytes)
    {
        try
        {
            bytes = Convert.FromHexString(hex);
            return true;
        }
        catch (FormatException)
        {
            bytes = [];
            return false;
        }
    }

    private bool TryRead(string? token, out long issuedAt, out long expires)
    {
        issuedAt = 0;
        expires = 0;
        if (string.IsNullOrEmpty(token))
        {
            return false;
        }

        var parts = token.Split(Separator);
        if (parts.Length != 3
            || !long.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out issuedAt)
            || !long.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out expires)
            || !TryReadHex(parts[2], out var signature))
        {
            return false;
        }

        return CryptographicOperations.FixedTimeEquals(signature, Sign(parts[0] + Separator + parts[1])) && expires > time.GetUtcNow().ToUnixTimeSeconds();
    }

    private byte[] Sign(string payload)
    {
        return HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(payload));
    }
}

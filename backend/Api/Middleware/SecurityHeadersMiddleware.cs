using System.Globalization;
using Microsoft.Extensions.Options;
using NewsFeed.Api.SecurityHeaders;

namespace NewsFeed.Api.Middleware;

/// <summary>
/// Adds the security headers to every response and removes the headers that name the server.
/// </summary>
public sealed class SecurityHeadersMiddleware
{
    private const string LocalhostName = "localhost";

    private readonly RequestDelegate next;
    private readonly SecurityHeadersOptions options;

    /// <summary>
    /// Creates the middleware.
    /// </summary>
    /// <param name="next">The next middleware.</param>
    /// <param name="options">The security header settings.</param>
    public SecurityHeadersMiddleware(RequestDelegate next, IOptions<SecurityHeadersOptions> options)
    {
        this.next = next;
        this.options = options.Value;
    }

    /// <summary>
    /// Registers the headers to be set when the response starts, and calls the next middleware.
    /// </summary>
    /// <param name="context">The request context.</param>
    /// <returns>A task that completes when the request is handled.</returns>
    public Task InvokeAsync(HttpContext context)
    {
        context.Response.OnStarting(() =>
        {
            Apply(context);
            return Task.CompletedTask;
        });
        return next(context);
    }

    private void Apply(HttpContext context)
    {
        var headers = context.Response.Headers;
        headers.XContentTypeOptions = "nosniff";
        headers.XFrameOptions = "DENY";
        headers["Cross-Origin-Opener-Policy"] = "same-origin";
        headers["Referrer-Policy"] = options.ReferrerPolicy;
        headers["Permissions-Policy"] = options.PermissionsPolicy;
        headers.ContentSecurityPolicy = options.ContentSecurityPolicy;
        headers.Remove("Server");
        headers.Remove("X-Powered-By");
        var host = context.Request.Host.Host;
        var isLocalhost = string.Equals(host, LocalhostName, StringComparison.OrdinalIgnoreCase);
        if (context.Request.IsHttps && !isLocalhost)
        {
            var seconds = options.HstsMaxAgeSeconds.ToString(CultureInfo.InvariantCulture);
            headers.StrictTransportSecurity = "max-age=" + seconds + "; includeSubDomains";
        }
    }
}

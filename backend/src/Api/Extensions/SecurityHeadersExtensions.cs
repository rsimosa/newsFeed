using NewsFeed.Api.Middleware;
using NewsFeed.Api.SecurityHeaders;

namespace NewsFeed.Api;

/// <summary>
/// Registers and starts the security headers.
/// </summary>
public static class SecurityHeadersExtensions
{
    /// <summary>
    /// Adds the security header options and checks them when the app starts.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the SecurityHeaders section.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddApiSecurityHeaders(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<SecurityHeadersOptions>()
            .Bind(configuration.GetSection(SecurityHeadersOptions.ConfigName))
            .Validate(IsValid, "SecurityHeaders options are not valid: every text must have a value and the max age must be above zero.")
            .ValidateOnStart();
        return services;
    }

    /// <summary>
    /// Adds the security header middleware. Call it before the other middleware.
    /// </summary>
    /// <param name="app">The app.</param>
    /// <returns>The app.</returns>
    public static WebApplication UseApiSecurityHeaders(this WebApplication app)
    {
        app.UseMiddleware<SecurityHeadersMiddleware>();
        return app;
    }

    private static bool IsValid(SecurityHeadersOptions options)
    {
        return !string.IsNullOrWhiteSpace(options.ContentSecurityPolicy)
            && !string.IsNullOrWhiteSpace(options.ReferrerPolicy)
            && !string.IsNullOrWhiteSpace(options.PermissionsPolicy)
            && options.HstsMaxAgeSeconds > 0;
    }
}

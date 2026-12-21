using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using NewsFeed.Api.RateLimiting;
using NewsFeed.Utilities;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api;

/// <summary>
/// Registers and starts the rate limiter and the forwarded headers.
/// </summary>
public static class RateLimitingExtensions
{
    private const string ApiPrefix = "/api";
    private const string HealthPath = "/health";
    private const string ApiCategory = "api";
    private const string StaticCategory = "static";
    private const int DefaultRetryAfterSeconds = 60;
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(1);

    /// <summary>
    /// Adds the rate limiter, its options, and the forwarded header options.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the RateLimit section.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddApiRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<RateLimitOptions>()
            .Bind(configuration.GetSection(RateLimitOptions.ConfigName))
            .Validate(IsValid, "RateLimit options are not valid: every value must be above zero.")
            .ValidateOnStart();

        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.ForwardLimit = 1;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
        });

        services.AddRateLimiter(options =>
        {
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ClientPartitionFor);
            options.OnRejected = RejectAsync;
        });
        return services;
    }

    /// <summary>
    /// Adds the forwarded headers and then the rate limiter. Call it after the security headers, so that a 429 answer has them.
    /// </summary>
    /// <param name="app">The app.</param>
    /// <returns>The app.</returns>
    public static WebApplication UseApiRateLimiting(this WebApplication app)
    {
        app.UseForwardedHeaders();
        app.UseRateLimiter();
        return app;
    }

    private static bool IsValid(RateLimitOptions options)
    {
        return options.PermitPerMinute > 0
            && options.StaticPermitPerMinute > 0;
    }

    private static bool IsHealth(HttpContext context)
    {
        return context.Request.Path.Equals(HealthPath, StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsApi(HttpContext context)
    {
        return context.Request.Path.StartsWithSegments(ApiPrefix);
    }

    private static RateLimitOptions OptionsOf(HttpContext context)
    {
        return context.RequestServices.GetRequiredService<IOptions<RateLimitOptions>>().Value;
    }

    private static RateLimitPartition<string> ClientPartitionFor(HttpContext context)
    {
        if (IsHealth(context))
        {
            return RateLimitPartition.GetNoLimiter(HealthPath);
        }

        var options = OptionsOf(context);
        var key = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        if (IsApi(context))
        {
            return FixedPartition(ApiCategory + ":" + key, options.PermitPerMinute);
        }

        return FixedPartition(StaticCategory + ":" + key, options.StaticPermitPerMinute);
    }

    private static RateLimitPartition<string> FixedPartition(string key, int permit)
    {
        return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = permit,
            Window = Window,
            QueueLimit = 0,
        });
    }

    private static async ValueTask RejectAsync(OnRejectedContext rejected, CancellationToken cancellationToken)
    {
        var context = rejected.HttpContext;
        var retryAfter = DefaultRetryAfterSeconds;
        if (rejected.Lease.TryGetMetadata(MetadataName.RetryAfter, out var delay))
        {
            retryAfter = Math.Max(1, (int)Math.Ceiling(delay.TotalSeconds));
        }

        context.Response.Headers.RetryAfter = retryAfter.ToString(CultureInfo.InvariantCulture);
        context.Response.Headers.CacheControl = "no-store";
        var log = context.RequestServices.GetRequiredService<ILog<RateLimitOptions>>();
        var category = StaticCategory;
        if (IsApi(context))
        {
            category = ApiCategory;
        }

        log.Warning("Rate limit exceeded for {Category} requests.", category);
        await Results.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "Too many requests").ExecuteAsync(context);
    }
}

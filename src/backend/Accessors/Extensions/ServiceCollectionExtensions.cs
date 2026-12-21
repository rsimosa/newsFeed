using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http.Resilience;
using Microsoft.Extensions.Options;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors;

/// <summary>
/// Registers the accessors in dependency injection.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds <see cref="IStoriesAccessor"/> with its options, and the utilities that it needs.
    /// Adds the keyed <see cref="IHttpClient"/> for Hacker News and <see cref="HackerNewsHttpClient"/>.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the Cache, Stories and HackerNews sections.</param>
    /// <param name="tuneResilience">An optional callback that changes the pipeline values, used by tests.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddAccessors(
        this IServiceCollection services,
        IConfiguration configuration,
        Action<HttpStandardResilienceOptions>? tuneResilience = null)
    {
        services.AddUtilities(configuration);
        services.AddOptions<HackerNewsOptions>()
            .Bind(configuration.GetSection(HackerNewsOptions.ConfigName))
            .Validate(IsHackerNewsValid, "HackerNews options are not valid: BaseUrl must be an absolute https URL that ends with a slash (http only for a loopback host).")
            .ValidateOnStart();

        services.AddJsonHttpClient(HackerNewsHttpClient.ClientName, provider => provider.GetRequiredService<IOptions<HackerNewsOptions>>().Value.BaseUrl, retryUnsafeMethods: true, tuneResilience);
        services.AddTransient<HackerNewsHttpClient>();

        services.AddOptions<StoriesOptions>()
            .Bind(configuration.GetSection(StoriesOptions.ConfigName))
            .Validate(IsValid, "Stories options are not valid: DiscussionUrlPrefix must be an absolute https URL and every other value must be above zero.")
            .ValidateOnStart();

        services.AddSingleton<IStoriesAccessor, StoriesAccessor>();
        return services;
    }

    private static bool IsValid(StoriesOptions options)
    {
        return Uri.TryCreate(options.DiscussionUrlPrefix, UriKind.Absolute, out var discussionUrl)
            && discussionUrl.Scheme == Uri.UriSchemeHttps
            && options.FreshFor > TimeSpan.Zero
            && options.MaxStories > 0
            && options.MaxConcurrency > 0
            && options.MaxTitleLength > 0
            && options.MaxUrlLength > 0
            && options.MaxListBytes > 0
            && options.MaxItemBytes > 0
            && options.MaxAuthorItems > 0
            && options.MaxUserBytes > 0;
    }

    private static bool IsAllowedScheme(Uri baseUrl)
    {
        if (baseUrl.Scheme == Uri.UriSchemeHttps)
        {
            return true;
        }

        return baseUrl.Scheme == Uri.UriSchemeHttp && baseUrl.IsLoopback;
    }

    private static bool IsHackerNewsValid(HackerNewsOptions options)
    {
        return Uri.TryCreate(options.BaseUrl, UriKind.Absolute, out var baseUrl)
            && IsAllowedScheme(baseUrl)
            && baseUrl.AbsolutePath.EndsWith('/');
    }
}

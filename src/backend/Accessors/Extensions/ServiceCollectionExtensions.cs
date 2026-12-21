using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors;

/// <summary>
/// Registers the accessors in dependency injection.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds <see cref="IStoriesAccessor"/> and the utilities that it needs.
    /// Adds the keyed <see cref="IHttpClient"/> for Hacker News and <see cref="HackerNewsHttpClient"/>.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the Cache and HackerNews sections.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddAccessors(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddUtilities(configuration);
        services.AddOptions<HackerNewsOptions>()
            .Bind(configuration.GetSection(HackerNewsOptions.ConfigName))
            .Validate(IsHackerNewsValid, "HackerNews options are not valid: BaseUrl must be an absolute https URL that ends with a slash (http only for a loopback host).")
            .ValidateOnStart();

        services.AddJsonHttpClient(HackerNewsHttpClient.ClientName, provider => provider.GetRequiredService<IOptions<HackerNewsOptions>>().Value.BaseUrl, retryUnsafeMethods: true);
        services.AddTransient<HackerNewsHttpClient>();

        services.AddSingleton<IStoriesAccessor, StoriesAccessor>();
        return services;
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

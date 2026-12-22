using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using NewsFeed.Accessors;

namespace NewsFeed.Managers;

/// <summary>
/// Registers the manager layer, and the layers below it, in dependency injection.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds the feed manager and the accessors that it needs.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the options of the layers.</param>
    /// <returns>The same service collection.</returns>
    public static IServiceCollection AddManagers(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddAccessors(configuration);
        services.AddScoped<IFeedManager, FeedManager>();
        return services;
    }
}

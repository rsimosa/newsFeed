using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors;

/// <summary>
/// Registers the accessors in dependency injection.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds <see cref="IStoriesAccessor"/> and the utilities that it needs.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the Cache section.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddAccessors(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddUtilities(configuration);
        services.AddSingleton<IStoriesAccessor, StoriesAccessor>();
        return services;
    }
}

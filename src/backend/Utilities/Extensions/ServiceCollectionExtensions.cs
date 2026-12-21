using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace NewsFeed.Utilities;

/// <summary>
/// Registers the utilities in dependency injection.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds <see cref="ILog{T}"/>.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the settings of the utilities.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddUtilities(this IServiceCollection services, IConfiguration configuration)
    {
        services.TryAddSingleton(typeof(ILog<>), typeof(Log<>));
        return services;
    }
}

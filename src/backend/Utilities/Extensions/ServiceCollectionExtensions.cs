using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

namespace NewsFeed.Utilities;

/// <summary>
/// Registers the utilities in dependency injection.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds <see cref="ILog{T}"/>, the clock, and <see cref="ICacheUtility"/> with its options.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that holds the Cache section.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddUtilities(this IServiceCollection services, IConfiguration configuration)
    {
        services.TryAddSingleton(typeof(ILog<>), typeof(Log<>));
        services.TryAddSingleton(TimeProvider.System);
        services.AddOptions<CacheOptions>()
            .Bind(configuration.GetSection(CacheOptions.ConfigName))
            .Validate(options => options.MaxEntries > 0, "Cache options are not valid: MaxEntries must be above zero.")
            .ValidateOnStart();
        services.TryAddSingleton<ICacheUtility>(provider => new CacheUtility(
            provider.GetRequiredService<TimeProvider>(),
            provider.GetRequiredService<IOptions<CacheOptions>>().Value.MaxEntries,
            provider.GetRequiredService<ILog<CacheUtility>>()));
        return services;
    }
}

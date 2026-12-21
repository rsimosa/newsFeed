namespace NewsFeed.Api;

/// <summary>
/// Registers the services of the API.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds the controllers of the API.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddApi(this IServiceCollection services)
    {
        services.AddControllers();
        return services;
    }
}

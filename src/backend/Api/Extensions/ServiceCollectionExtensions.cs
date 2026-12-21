namespace NewsFeed.Api;

/// <summary>
/// Registers the services of the API.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds the controllers and the OpenAPI document v1.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddApi(this IServiceCollection services)
    {
        services.AddControllers();
        services.AddOpenApi("v1");
        return services;
    }
}

namespace NewsFeed.Api;

/// <summary>
/// Registers the services of the API.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Adds the controllers, the OpenAPI document v1, the problem answers, and the exception handlers.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddApi(this IServiceCollection services)
    {
        services.AddProblemDetails();
        services.AddControllers();
        services.AddOpenApi("v1");
        services.AddExceptionHandler<RequestNotValidExceptionHandler>();
        services.AddExceptionHandler<NewsFeedExceptionHandler>();
        services.AddExceptionHandler<UnhandledExceptionHandler>();
        return services;
    }
}

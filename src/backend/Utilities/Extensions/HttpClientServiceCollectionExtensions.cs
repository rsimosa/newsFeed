using Microsoft.Extensions.DependencyInjection;

namespace NewsFeed.Utilities;

/// <summary>
/// Registers the JSON HTTP client of the app.
/// </summary>
public static class HttpClientServiceCollectionExtensions
{
    /// <summary>
    /// Adds a named <see cref="HttpClient"/> and a keyed <see cref="IHttpClient"/> for one web service. The primary handler follows no redirect and closes pooled connections after two minutes.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="name">The key of the client.</param>
    /// <param name="baseAddress">Gives the absolute base address of the web service.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddJsonHttpClient(
        this IServiceCollection services,
        string name,
        Func<IServiceProvider, string> baseAddress)
    {
        services.AddHttpClient(name, (provider, client) => client.BaseAddress = new Uri(baseAddress(provider)))
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
            {
                AllowAutoRedirect = false,
                PooledConnectionLifetime = TimeSpan.FromMinutes(2),
            });
        services.AddKeyedTransient<IHttpClient>(name, (provider, _) => new JsonHttpClient(
            provider.GetRequiredService<IHttpClientFactory>().CreateClient(name),
            provider.GetRequiredService<ILog<JsonHttpClient>>()));
        return services;
    }
}

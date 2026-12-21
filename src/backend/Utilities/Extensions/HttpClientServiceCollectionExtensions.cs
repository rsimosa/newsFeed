using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http.Resilience;

namespace NewsFeed.Utilities;

/// <summary>
/// Registers the JSON HTTP client of the app.
/// </summary>
public static class HttpClientServiceCollectionExtensions
{
    /// <summary>
    /// Adds a named <see cref="HttpClient"/> and a keyed <see cref="IHttpClient"/> for one web service. The primary handler follows no redirect and closes pooled connections after two minutes. The client has the standard resilience handler.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="name">The key of the client.</param>
    /// <param name="baseAddress">Gives the absolute base address of the web service.</param>
    /// <param name="retryUnsafeMethods">False for a service where a retried POST does harm, for example a token that works once.</param>
    /// <param name="tuneResilience">An optional callback that changes the pipeline values, used by tests.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddJsonHttpClient(
        this IServiceCollection services,
        string name,
        Func<IServiceProvider, string> baseAddress,
        bool retryUnsafeMethods,
        Action<HttpStandardResilienceOptions>? tuneResilience = null)
    {
        var bodyTimeout = TotalTimeout(tuneResilience);
        services.AddHttpClient(name, (provider, client) => client.BaseAddress = new Uri(baseAddress(provider)))
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
            {
                AllowAutoRedirect = false,
                PooledConnectionLifetime = TimeSpan.FromMinutes(2),
            })
            .AddStandardResilienceHandler(resilience =>
            {
                TuneResilience(resilience, tuneResilience);
                if (!retryUnsafeMethods)
                {
                    resilience.Retry.DisableForUnsafeHttpMethods();
                }
            });
        services.AddKeyedTransient<IHttpClient>(name, (provider, _) => new JsonHttpClient(
            provider.GetRequiredService<IHttpClientFactory>().CreateClient(name),
            provider.GetRequiredService<ILog<JsonHttpClient>>(),
            bodyTimeout));
        return services;
    }

    private static TimeSpan TotalTimeout(Action<HttpStandardResilienceOptions>? tuneResilience)
    {
        var resilience = new HttpStandardResilienceOptions();
        TuneResilience(resilience, tuneResilience);
        return resilience.TotalRequestTimeout.Timeout;
    }

    private static void TuneResilience(HttpStandardResilienceOptions resilience, Action<HttpStandardResilienceOptions>? tuneResilience)
    {
        resilience.AttemptTimeout.Timeout = TimeSpan.FromSeconds(3);
        resilience.Retry.MaxRetryAttempts = 3;
        resilience.Retry.BackoffType = Polly.DelayBackoffType.Exponential;
        resilience.Retry.UseJitter = true;
        resilience.Retry.Delay = TimeSpan.FromMilliseconds(500);
        resilience.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(10);
        resilience.CircuitBreaker.FailureRatio = 0.5;
        resilience.CircuitBreaker.SamplingDuration = TimeSpan.FromSeconds(30);
        resilience.CircuitBreaker.MinimumThroughput = 10;
        resilience.CircuitBreaker.BreakDuration = TimeSpan.FromSeconds(30);
        tuneResilience?.Invoke(resilience);
    }
}

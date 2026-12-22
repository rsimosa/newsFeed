using Azure.Monitor.OpenTelemetry.AspNetCore;

namespace NewsFeed.Api;

/// <summary>
/// Sends the requests, logs, and metrics of the app to Application Insights.
/// </summary>
public static class TelemetryExtensions
{
    /// <summary>
    /// The configuration key that holds the Application Insights connection string.
    /// </summary>
    public const string ConnectionStringKey = "APPLICATIONINSIGHTS_CONNECTION_STRING";

    /// <summary>
    /// Adds the Azure Monitor exporter when the connection string is set. Without it, local runs and tests send nothing.
    /// </summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The configuration that can hold the connection string.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddApiTelemetry(this IServiceCollection services, IConfiguration configuration)
    {
        if (string.IsNullOrWhiteSpace(configuration[ConnectionStringKey]))
        {
            return services;
        }

        services.AddOpenTelemetry().UseAzureMonitor();
        return services;
    }
}

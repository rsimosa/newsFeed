using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace NewsFeed.Utilities.Tests;

/// <summary>
/// Builds a real client with a fake handler.
/// </summary>
internal static class TestClients
{
    /// <summary>
    /// The key of the test client.
    /// </summary>
    public const string ClientName = "test";

    /// <summary>
    /// Builds the service provider with the fake handler as primary handler.
    /// </summary>
    /// <param name="handler">The fake handler.</param>
    /// <param name="logs">A log provider that keeps the messages, or null to drop them.</param>
    /// <returns>The service provider.</returns>
    public static ServiceProvider Build(
        HttpMessageHandler handler,
        ILoggerProvider? logs = null)
    {
        var services = new ServiceCollection();
        services.AddLogging(builder => builder.AddProvider(logs ?? new ListLoggerProvider()));
        services.AddUtilities(new ConfigurationBuilder().Build());
        services.AddJsonHttpClient(ClientName, _ => "https://test.example/v0/");
        services.AddHttpClient(ClientName)
            .ConfigurePrimaryHttpMessageHandler(() => handler);
        return services.BuildServiceProvider();
    }

    /// <summary>
    /// Builds the client with the fake handler.
    /// </summary>
    /// <param name="handler">The fake handler.</param>
    /// <param name="logs">A log provider that keeps the messages, or null to drop them.</param>
    /// <returns>The client.</returns>
    public static IHttpClient Create(
        HttpMessageHandler handler,
        ILoggerProvider? logs = null)
    {
        return Build(handler, logs).GetRequiredKeyedService<IHttpClient>(ClientName);
    }
}

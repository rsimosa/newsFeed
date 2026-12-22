using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the registration of the Application Insights exporter.
/// </summary>
public sealed class TelemetryExtensionsTests
{
    private const string ConnectionString = "InstrumentationKey=00000000-0000-0000-0000-000000000000";

    /// <summary>
    /// Checks that an empty or missing connection string adds no service, so local runs and tests send nothing.
    /// </summary>
    /// <param name="value">The connection string, or null for none.</param>
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    public void NoConnectionStringAddsNothing(string? value)
    {
        var services = new ServiceCollection();

        services.AddApiTelemetry(Configure(value));

        Assert.Empty(services);
    }

    /// <summary>
    /// Checks that a connection string adds the exporter services.
    /// </summary>
    [Fact]
    public void ConnectionStringAddsTheExporter()
    {
        var services = new ServiceCollection();

        services.AddApiTelemetry(Configure(ConnectionString));

        Assert.NotEmpty(services);
    }

    private static IConfiguration Configure(string? value)
    {
        var settings = new Dictionary<string, string?> { [TelemetryExtensions.ConnectionStringKey] = value };
        return new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
    }
}

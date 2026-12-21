using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http;
using Microsoft.Extensions.Options;

namespace NewsFeed.Utilities.Tests;

/// <summary>
/// Tests for the primary handler of the JSON client.
/// </summary>
public class JsonHttpClientHandlerTests
{
    /// <summary>
    /// The primary handler closes pooled connections after two minutes.
    /// </summary>
    [Fact]
    public void PrimaryHandlerRecyclesConnectionsAfterTwoMinutes()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddUtilities(new ConfigurationBuilder().Build());
        services.AddJsonHttpClient(TestClients.ClientName, _ => "https://test.example/v0/", retryUnsafeMethods: true);
        using var provider = services.BuildServiceProvider();
        var options = provider.GetRequiredService<IOptionsMonitor<HttpClientFactoryOptions>>().Get(TestClients.ClientName);
        var builder = new CaptureHandlerBuilder(provider);

        foreach (var action in options.HttpMessageHandlerBuilderActions)
        {
            action(builder);
        }

        var handler = Assert.IsType<SocketsHttpHandler>(builder.PrimaryHandler);
        Assert.Equal(TimeSpan.FromMinutes(2), handler.PooledConnectionLifetime);
    }

    private sealed class CaptureHandlerBuilder(IServiceProvider provider) : HttpMessageHandlerBuilder
    {
        public override string? Name { get; set; }

        public override HttpMessageHandler PrimaryHandler { get; set; } = new HttpClientHandler();

        public override IList<DelegatingHandler> AdditionalHandlers { get; } = [];

        public override IServiceProvider Services { get; } = provider;

        public override HttpMessageHandler Build()
        {
            return PrimaryHandler;
        }
    }
}

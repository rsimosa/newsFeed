using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using NewsFeed.Managers;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Starts the app with a fake feed manager so that no test reaches the layers below.
/// </summary>
public sealed class TestApiFactory : WebApplicationFactory<Program>
{
    /// <summary>
    /// The fake manager that a test sets up.
    /// </summary>
    public IFeedManager Manager { get; } = Substitute.For<IFeedManager>();

    /// <inheritdoc />
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IFeedManager>();
            services.AddSingleton(Manager);
        });
    }
}

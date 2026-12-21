using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using NewsFeed.Accessors;
using NewsFeed.Managers;

namespace NewsFeed.Api.IntegrationTests;

/// <summary>
/// Tests that the app registers each layer in dependency injection.
/// </summary>
public class LayerRegistrationTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    /// <summary>
    /// The app resolves the feed manager in a scope and the stories accessor from the root.
    /// </summary>
    [Fact]
    public void AppResolvesTheManagerAndTheAccessor()
    {
        using var scope = factory.Services.CreateScope();

        var manager = scope.ServiceProvider.GetRequiredService<IFeedManager>();
        var accessor = factory.Services.GetRequiredService<IStoriesAccessor>();

        Assert.IsType<FeedManager>(manager);
        Assert.IsType<StoriesAccessor>(accessor);
    }
}

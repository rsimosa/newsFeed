using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the separate rate limit of static files.
/// </summary>
public sealed class RateLimitStaticTests : IDisposable
{
    private readonly string webRoot = Directory.CreateTempSubdirectory("webroot").FullName;
    private readonly WebApplicationFactory<Program> factory;

    /// <summary>
    /// Creates a web root with index.html and starts the app with a small API limit and a larger static limit.
    /// </summary>
    public RateLimitStaticTests()
    {
        File.WriteAllText(Path.Combine(webRoot, "index.html"), "<html>page</html>");
        factory = new TestApiFactory().WithWebHostBuilder(builder =>
        {
            builder.UseWebRoot(webRoot);
            builder.UseSetting("RateLimit:PermitPerMinute", "1");
            builder.UseSetting("RateLimit:StaticPermitPerMinute", "3");
        });
    }

    /// <summary>
    /// Deletes the app and the temp web root.
    /// </summary>
    public void Dispose()
    {
        factory.Dispose();
        Directory.Delete(webRoot, true);
    }

    /// <summary>
    /// Checks that the static limit is separate from the API limit.
    /// </summary>
    [Fact]
    public async Task StaticPolicyIsSeparate()
    {
        using var client = factory.CreateClient();

        var statuses = new List<HttpStatusCode>();
        for (var n = 0; n < 3; n++)
        {
            using var response = await client.GetAsync("/");
            statuses.Add(response.StatusCode);
        }

        using var blockedPage = await client.GetAsync("/");
        using var firstApi = await client.GetAsync("/api/unknown");
        using var blockedApi = await client.GetAsync("/api/unknown");

        Assert.All(statuses, status => Assert.Equal(HttpStatusCode.OK, status));
        Assert.Equal(HttpStatusCode.TooManyRequests, blockedPage.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, firstApi.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, blockedApi.StatusCode);
    }
}

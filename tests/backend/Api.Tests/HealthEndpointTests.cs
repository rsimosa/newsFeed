using System.Net;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the health endpoint.
/// </summary>
public class HealthEndpointTests(RealApiFactory factory) : IClassFixture<RealApiFactory>
{
    /// <summary>
    /// GET /health answers with status 200.
    /// </summary>
    [Fact]
    public async Task GetHealthReturnsOk()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}

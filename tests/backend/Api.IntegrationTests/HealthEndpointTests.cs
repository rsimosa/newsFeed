using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;

namespace NewsFeed.Api.IntegrationTests;

/// <summary>
/// Tests for the health endpoint.
/// </summary>
public class HealthEndpointTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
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

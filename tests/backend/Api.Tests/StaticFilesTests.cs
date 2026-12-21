using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for static file serving and the SPA fallback.
/// </summary>
public sealed class StaticFilesTests : IDisposable
{
    private const string Page = "<html>page</html>";
    private readonly string webRoot = Directory.CreateTempSubdirectory("webroot").FullName;
    private readonly WebApplicationFactory<Program> factory;

    /// <summary>
    /// Creates a web root with index.html and starts the app on it.
    /// </summary>
    public StaticFilesTests()
    {
        File.WriteAllText(Path.Combine(webRoot, "index.html"), Page);
        factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b => b.UseWebRoot(webRoot));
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
    /// Checks that the root and an unknown non-API path return index.html.
    /// </summary>
    /// <param name="path">The request path.</param>
    [Theory]
    [InlineData("/")]
    [InlineData("/some/route")]
    public async Task PageRoutesReturnIndexPage(string path)
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(Page, await response.Content.ReadAsStringAsync());
    }

    /// <summary>
    /// Checks that /health answers with the text ok and not the page.
    /// </summary>
    [Fact]
    public async Task HealthReturnsOkText()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("ok", await response.Content.ReadAsStringAsync());
    }

    /// <summary>
    /// Checks that an unknown path under /api answers 404 and not the page.
    /// </summary>
    [Fact]
    public async Task UnknownApiPathReturnsNotFound()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/unknown");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}

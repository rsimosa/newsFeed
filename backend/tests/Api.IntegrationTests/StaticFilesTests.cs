using System.IO.Compression;
using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace NewsFeed.Api.IntegrationTests;

/// <summary>
/// Tests for static file serving, the SPA fallback, and cache headers.
/// </summary>
public sealed class StaticFilesTests : IDisposable
{
    private const string Page = "<html>page</html>";
    private readonly string webRoot = Directory.CreateTempSubdirectory("webroot").FullName;
    private readonly WebApplicationFactory<Program> factory;

    /// <summary>
    /// Creates a web root with index.html and a hashed script, and starts the app on it.
    /// </summary>
    public StaticFilesTests()
    {
        File.WriteAllText(Path.Combine(webRoot, "index.html"), Page);
        File.WriteAllText(Path.Combine(webRoot, "main-ABCDEF12.js"), "var a;");
        File.WriteAllText(Path.Combine(webRoot, "favicon.svg"), "icon");
        File.WriteAllText(Path.Combine(webRoot, "favicon.ico"), "icon");
        File.WriteAllText(Path.Combine(webRoot, "apple-touch-icon.png"), "icon");
        File.WriteAllText(Path.Combine(webRoot, "logo-heat.png"), "icon");
        File.WriteAllText(Path.Combine(webRoot, "app.js"), "var b;");
        File.WriteAllText(Path.Combine(webRoot, "main-ABCDEF1.js"), "var c;");
        File.WriteAllText(Path.Combine(webRoot, "main-ABCDEF12.map"), "{}");
        File.WriteAllText(Path.Combine(webRoot, "data.json"), "{}");
        File.WriteAllText(Path.Combine(webRoot, "styles-ABCDEF12.css"), "a{}");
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
    /// Checks that a script is compressed with Brotli when the client accepts Brotli, and that it keeps its cache header.
    /// </summary>
    [Fact]
    public async Task ScriptIsCompressedWhenBrotliIsAccepted()
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/main-ABCDEF12.js");
        request.Headers.AcceptEncoding.ParseAdd("gzip, br");

        using var response = await client.SendAsync(request);

        await using var body = new BrotliStream(await response.Content.ReadAsStreamAsync(), CompressionMode.Decompress);
        using var reader = new StreamReader(body);
        Assert.Equal("var a;", await reader.ReadToEndAsync());
        Assert.Equal(["br"], response.Content.Headers.ContentEncoding);
        Assert.Equal("public, max-age=31536000, immutable", response.Headers.CacheControl?.ToString());
        Assert.Contains("Accept-Encoding", response.Headers.Vary);
    }

    /// <summary>
    /// Checks that a script is compressed with gzip when the client accepts only gzip.
    /// </summary>
    [Fact]
    public async Task ScriptIsCompressedWhenOnlyGzipIsAccepted()
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/main-ABCDEF12.js");
        request.Headers.AcceptEncoding.ParseAdd("gzip");

        using var response = await client.SendAsync(request);

        await using var body = new GZipStream(await response.Content.ReadAsStreamAsync(), CompressionMode.Decompress);
        using var reader = new StreamReader(body);
        Assert.Equal("var a;", await reader.ReadToEndAsync());
        Assert.Equal(["gzip"], response.Content.Headers.ContentEncoding);
    }

    /// <summary>
    /// Checks the cache header of each kind of file: hashed files are immutable, the icons and the logo have a short public cache, index.html must be revalidated, and a file without a build hash, a hash that is too short, a hash on a file type that is not listed, or a JSON file gets none.
    /// </summary>
    /// <param name="path">The request path.</param>
    /// <param name="expected">The expected Cache-Control header, or null for none.</param>
    [Theory]
    [InlineData("/main-ABCDEF12.js", "public, max-age=31536000, immutable")]
    [InlineData("/styles-ABCDEF12.css", "public, max-age=31536000, immutable")]
    [InlineData("/favicon.svg", "public, max-age=300")]
    [InlineData("/favicon.ico", "public, max-age=300")]
    [InlineData("/apple-touch-icon.png", "public, max-age=300")]
    [InlineData("/logo-heat.png", "public, max-age=300")]
    [InlineData("/index.html", "no-cache")]
    [InlineData("/app.js", null)]
    [InlineData("/main-ABCDEF1.js", null)]
    [InlineData("/main-ABCDEF12.map", null)]
    [InlineData("/data.json", null)]
    public async Task CacheControlByFile(string path, string? expected)
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(expected, response.Headers.CacheControl?.ToString());
    }
}

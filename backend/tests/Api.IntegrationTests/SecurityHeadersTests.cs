using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace NewsFeed.Api.IntegrationTests;

/// <summary>
/// Tests for the security headers on the answers of the app.
/// </summary>
public sealed class SecurityHeadersTests : IDisposable
{
    private readonly string webRoot = Directory.CreateTempSubdirectory("webroot").FullName;
    private readonly WebApplicationFactory<Program> factory;

    /// <summary>
    /// Creates a web root with index.html and starts the app on it.
    /// </summary>
    public SecurityHeadersTests()
    {
        File.WriteAllText(Path.Combine(webRoot, "index.html"), "<html>page</html>");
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
    /// Checks that every security header is on the page, health, and unknown API answers.
    /// </summary>
    /// <param name="path">The request path.</param>
    /// <param name="status">The expected status code.</param>
    /// <returns>A task that completes when the check is done.</returns>
    [Theory]
    [InlineData("/", HttpStatusCode.OK)]
    [InlineData("/health", HttpStatusCode.OK)]
    [InlineData("/api/unknown", HttpStatusCode.NotFound)]
    [InlineData("/api/v1/authors/bad%20id", HttpStatusCode.BadRequest)]
    public async Task EveryAnswerHasTheSecurityHeaders(string path, HttpStatusCode status)
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(path);

        Assert.Equal(status, response.StatusCode);
        Assert.Equal("nosniff", Single(response, "X-Content-Type-Options"));
        Assert.Equal("DENY", Single(response, "X-Frame-Options"));
        Assert.Equal("same-origin", Single(response, "Cross-Origin-Opener-Policy"));
        Assert.Equal("strict-origin-when-cross-origin", Single(response, "Referrer-Policy"));
        Assert.Contains("camera=()", Single(response, "Permissions-Policy"));
        Assert.NotEmpty(Single(response, "Content-Security-Policy"));
        Assert.False(response.Headers.Contains("Server"));
        Assert.False(response.Headers.Contains("X-Powered-By"));
    }

    /// <summary>
    /// Checks that the policy allows no eval, bans framing and plugins, and allows scripts from itself and the human check host only.
    /// </summary>
    /// <returns>A task that completes when the check is done.</returns>
    [Fact]
    public async Task PolicyHasNoEvalAndBansFraming()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/");
        var policy = Single(response, "Content-Security-Policy");

        Assert.DoesNotContain("'unsafe-eval'", policy);
        Assert.Contains("frame-ancestors 'none'", policy);
        Assert.Contains("object-src 'none'", policy);
        Assert.Contains("script-src 'self' https://challenges.cloudflare.com;", policy);
    }

    /// <summary>
    /// Checks that the policy allows the frame of the human check widget from the same host as the script, and limits the base URI.
    /// </summary>
    /// <returns>A task that completes when the check is done.</returns>
    [Fact]
    public async Task PolicyAllowsTheHumanCheckFrameAndLimitsTheBaseUri()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/");
        var policy = Single(response, "Content-Security-Policy");

        Assert.Contains("frame-src https://challenges.cloudflare.com;", policy);
        Assert.Contains("base-uri 'self'", policy);
    }

    /// <summary>
    /// Checks that the policy allows inline styles, which Angular adds for each component.
    /// </summary>
    /// <returns>A task that completes when the check is done.</returns>
    [Fact]
    public async Task PolicyAllowsInlineStyles()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/");
        var policy = Single(response, "Content-Security-Policy");

        Assert.Contains("style-src 'self' 'unsafe-inline';", policy);
    }

    /// <summary>
    /// Checks that HSTS is on when the forwarded protocol is HTTPS and off for plain HTTP, and off on localhost so that a browser does not pin localhost to HTTPS.
    /// </summary>
    /// <param name="host">The host name of the request.</param>
    /// <param name="protocol">The forwarded protocol.</param>
    /// <param name="expected">The expected HSTS header, or null for no header.</param>
    /// <returns>A task that completes when the check is done.</returns>
    [Theory]
    [InlineData("example.test", "https", "max-age=31536000; includeSubDomains")]
    [InlineData("example.test", "http", null)]
    [InlineData("localhost", "https", null)]
    [InlineData("LOCALHOST", "https", null)]
    public async Task HstsByHostAndScheme(string host, string protocol, string? expected)
    {
        using var client = factory.CreateClient();
        using var request = HealthRequest(host, protocol);

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        if (expected is null)
        {
            Assert.False(response.Headers.Contains("Strict-Transport-Security"));
        }
        else
        {
            Assert.Equal(expected, Single(response, "Strict-Transport-Security"));
        }
    }

    private static HttpRequestMessage HealthRequest(string host, string protocol)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/health");
        request.Headers.Host = host;
        request.Headers.Add("X-Forwarded-Proto", protocol);
        return request;
    }

    private static string Single(HttpResponseMessage response, string name)
    {
        Assert.True(response.Headers.TryGetValues(name, out var values), name + " is missing");
        return Assert.Single(values);
    }
}

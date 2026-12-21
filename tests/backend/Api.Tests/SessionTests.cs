using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using NewsFeed.Api.HumanVerification;
using NewsFeed.Common;
using NewsFeed.Managers;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the session endpoint.
/// </summary>
public sealed class SessionTests : IDisposable
{
    private const string StoriesUrl = "/api/v1/stories";
    private const string SessionUrl = "/api/v1/session";
    private readonly TestApiFactory factory = new();
    private StubHandler cloudflare = StubHandler.Verdict(true);

    /// <summary>
    /// Deletes the app.
    /// </summary>
    public void Dispose()
    {
        factory.Dispose();
    }

    /// <summary>
    /// With no check, stories load without a session and the session endpoint says so.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task NoCheckNeedsNoSession()
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(new GetStoriesResult
        {
            Page = new StoriesPage
            {
                Stories = [],
                Total = 0,
                PageCount = 0,
                Page = 1,
                PageSize = 10,
                UpdatedAt = DateTimeOffset.UtcNow,
                IsStale = false,
            },
        });
        using var client = factory.CreateClient();

        using var stories = await client.GetAsync(StoriesUrl);
        using var response = await client.GetAsync(SessionUrl);
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, stories.StatusCode);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.False(session.GetProperty("required").GetBoolean());
        Assert.True(session.GetProperty("active").GetBoolean());
        Assert.Equal(string.Empty, session.GetProperty("siteKey").GetString());
        Assert.Equal(string.Empty, session.GetProperty("scriptUrl").GetString());
    }

    /// <summary>
    /// The path match ignores the case and a final slash.
    /// </summary>
    /// <param name="url">The URL of the session endpoint.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("/API/v1/Session")]
    [InlineData("/api/v1/session/")]
    public async Task PathMatchIgnoresCaseAndFinalSlash(string url)
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    /// <summary>
    /// The session endpoint gives the site key and says that the browser has no session yet.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SessionEndpointGivesTheSiteKey()
    {
        using var client = CreateClient();

        using var response = await client.GetAsync(SessionUrl);
        var session = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.True(session.GetProperty("required").GetBoolean());
        Assert.False(session.GetProperty("active").GetBoolean());
        Assert.Equal("the-site", session.GetProperty("siteKey").GetString());
        Assert.Equal("https://challenges.cloudflare.com/turnstile/v0/api.js", session.GetProperty("scriptUrl").GetString());
    }

    /// <summary>
    /// A passed check answers 204 and sets the session cookie, and the session endpoint then says that the session is active.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PassedCheckSetsTheSessionCookie()
    {
        using var client = CreateClient();

        using var started = await client.PostAsJsonAsync(SessionUrl, new { challengeToken = "good" });
        var session = await client.GetFromJsonAsync<JsonElement>(SessionUrl);

        Assert.Equal(HttpStatusCode.NoContent, started.StatusCode);
        var cookie = Assert.Single(started.Headers.GetValues("Set-Cookie"));
        Assert.StartsWith("nf_session=", cookie, StringComparison.Ordinal);
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/api", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("max-age=1800", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.True(session.GetProperty("active").GetBoolean());
    }

    /// <summary>
    /// A token that fails the check gives 403 and no cookie. A body without a token gives 403 and no request to the service.
    /// </summary>
    /// <param name="body">The JSON body of the request.</param>
    /// <param name="verdict">True when the stub service passes every token.</param>
    /// <param name="requests">The expected number of requests to the stub service.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("{\"challengeToken\":\"bad\"}", false, 1)]
    [InlineData("{}", true, 0)]
    public async Task FailedCheckAnswers403WithoutACookie(string body, bool verdict, int requests)
    {
        cloudflare = StubHandler.Verdict(verdict);
        using var client = CreateClient();
        using var content = new StringContent(body, System.Text.Encoding.UTF8, "application/json");

        using var response = await client.PostAsync(SessionUrl, content);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
        Assert.Equal(requests, cloudflare.Requests.Count);
    }

    /// <summary>
    /// A service that does not answer gives 503 with Retry-After and no cookie.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnavailableServiceAnswers503()
    {
        cloudflare = new StubHandler((_, _) => throw new HttpRequestException("down"));
        using var client = CreateClient();

        using var response = await client.PostAsJsonAsync(SessionUrl, new { challengeToken = "t" });

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal(TimeSpan.FromSeconds(5), response.Headers.RetryAfter?.Delta);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    /// <summary>
    /// A body that is not JSON, has the wrong content type, or has no content gives 400 and no request to the service.
    /// </summary>
    /// <param name="body">The body of the request.</param>
    /// <param name="contentType">The content type of the request.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("{not json", "application/json")]
    [InlineData("", "application/json")]
    [InlineData("null", "application/json")]
    [InlineData("{\"challengeToken\":\"good\"}", "text/plain")]
    public async Task InvalidBodyAnswers400(string body, string contentType)
    {
        using var client = CreateClient();
        using var content = new StringContent(body, System.Text.Encoding.UTF8, contentType);

        using var response = await client.PostAsync(SessionUrl, content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.False(response.Headers.Contains("Set-Cookie"));
        Assert.Empty(cloudflare.Requests);
    }

    /// <summary>
    /// A method other than GET and POST on the session endpoint gives 405 with the Allow header.
    /// </summary>
    /// <param name="method">The HTTP method.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    [InlineData("HEAD")]
    public async Task OtherMethodsAnswer405(string method)
    {
        using var client = CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), SessionUrl);

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
        Assert.Equal(["GET", "POST"], response.Content.Headers.Allow.Order());
    }

    /// <summary>
    /// With the check off, a POST gives 204 and no cookie, and the service is not called.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CheckOffPostOpensNoSession()
    {
        using var client = CreateClient(required: false);

        using var response = await client.PostAsJsonAsync(SessionUrl, new { challengeToken = "t" });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
        Assert.Empty(cloudflare.Requests);
    }

    private HttpClient CreateClient(bool required = true)
    {
        var configured = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Session:Required", required.ToString());
            builder.UseSetting("Session:Lifetime", "00:30:00");
            builder.UseSetting("Session:SigningKey", "a-test-signing-key-with-32-chars!!");
            builder.UseSetting("HumanVerification:SiteKey", "the-site");
            builder.UseSetting("HumanVerification:SecretKey", "the-secret");
            builder.ConfigureServices(services =>
            {
                services.AddHttpClient(TurnstileVerifier.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => cloudflare);
            });
        });
        return configured.CreateClient();
    }
}

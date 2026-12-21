using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using NewsFeed.Api.HumanVerification;
using NewsFeed.Common;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the human check, the session endpoint, and the middleware in front of the stories endpoints.
/// </summary>
public sealed class SessionTests : IDisposable
{
    private const string StoriesUrl = "/api/v1/stories";
    private const string SessionUrl = "/api/v1/session";
    private readonly TestApiFactory factory = new();
    private readonly MutableTime time = new();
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
        factory.Seed();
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
    /// With the check on, stories, comments and author requests answer 403 without a session.
    /// </summary>
    /// <param name="url">The URL of the endpoint.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(StoriesUrl)]
    [InlineData("/api/v1/stories/1/comments")]
    [InlineData("/api/v1/authors/pg")]
    [InlineData("/api/v1/authors/pg/stories")]
    [InlineData("/API/v1/Authors/pg")]
    public async Task CheckOnAnswers403WithoutASession(string url)
    {
        using var client = CreateClient();

        using var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.False(response.Headers.Contains("ETag"));
        await factory.Accessor.DidNotReceiveWithAnyArgs().GetStoriesAsync(default!);
        await factory.Accessor.DidNotReceiveWithAnyArgs().GetCommentsAsync(default!);
        await factory.Accessor.DidNotReceiveWithAnyArgs().GetAuthorAsync(default!);
        await factory.Accessor.DidNotReceiveWithAnyArgs().GetAuthorStoriesAsync(default!);
    }

    /// <summary>
    /// A passed check sets a cookie, and the cookie opens the author routes.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PassedCheckOpensTheAuthors()
    {
        factory.SeedAuthor(TestApiFactory.CreateAuthor("pg", DateTimeOffset.UnixEpoch), new StoriesSnapshot { Stories = [], FetchedAt = DateTimeOffset.UnixEpoch });
        using var client = CreateClient();

        using var started = await client.PostAsJsonAsync(SessionUrl, new { challengeToken = "good" });
        using var profile = await client.GetAsync("/api/v1/authors/pg");
        using var stories = await client.GetAsync("/api/v1/authors/pg/stories");

        Assert.Equal(HttpStatusCode.OK, profile.StatusCode);
        Assert.Equal(HttpStatusCode.OK, stories.StatusCode);
    }

    /// <summary>
    /// With the check off, the author routes need no session.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CheckOffNeedsNoSessionForAuthors()
    {
        factory.SeedAuthor(TestApiFactory.CreateAuthor("pg", DateTimeOffset.UnixEpoch), null);
        using var client = CreateClient(required: false);

        using var profile = await client.GetAsync("/api/v1/authors/pg");

        Assert.Equal(HttpStatusCode.OK, profile.StatusCode);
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
        Assert.Equal("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit", session.GetProperty("scriptUrl").GetString());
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
    /// A passed check sets a cookie, and the cookie opens the stories.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PassedCheckOpensTheStories()
    {
        SeedStories();
        using var client = CreateClient();

        using var started = await client.PostAsJsonAsync(SessionUrl, new { challengeToken = "good" });
        using var stories = await client.GetAsync(StoriesUrl);

        Assert.Equal(HttpStatusCode.NoContent, started.StatusCode);
        Assert.Equal(HttpStatusCode.OK, stories.StatusCode);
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
    /// A cookie that the app did not sign gives 403.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ForgedCookieAnswers403()
    {
        using var client = CreateClient(handleCookies: false);

        using var response = await Get(client, "nf_session=99999999999.AAAA");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    /// <summary>
    /// A stories request near the end of the session gets a new cookie, and a request early in the session gets none.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StoriesRequestRenewsTheCookieNearTheEndOfTheSession()
    {
        SeedStories();
        using var client = CreateClient(handleCookies: false);
        using var started = await client.PostAsJsonAsync(SessionUrl, new { challengeToken = "good" });
        var cookie = Assert.Single(started.Headers.GetValues("Set-Cookie")).Split(';')[0];

        using var early = await Get(client, cookie);
        time.Now = time.Now.AddMinutes(20);
        using var late = await Get(client, cookie);

        Assert.Equal(HttpStatusCode.OK, early.StatusCode);
        Assert.False(early.Headers.Contains("Set-Cookie"));
        Assert.Equal(HttpStatusCode.OK, late.StatusCode);
        Assert.StartsWith("nf_session=", Assert.Single(late.Headers.GetValues("Set-Cookie")), StringComparison.Ordinal);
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

    /// <summary>
    /// With the check off, a stories request does not get a cookie, even when it brings one.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CheckOffDoesNotRenewTheCookie()
    {
        SeedStories();
        using var client = CreateClient(required: false, handleCookies: false);

        using var response = await Get(client, "nf_session=1.2.AA");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    /// <summary>
    /// The session endpoint counts against the rate limit, like the other API paths.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SessionEndpointIsRateLimited()
    {
        using var client = CreateClient(permitPerMinute: "2");

        using var first = await client.GetAsync(SessionUrl);
        using var second = await client.GetAsync(SessionUrl);
        using var third = await client.GetAsync(SessionUrl);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, third.StatusCode);
    }

    private static Task<HttpResponseMessage> Get(HttpClient client, string cookie)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, StoriesUrl);
        request.Headers.Add("Cookie", cookie);
        return client.SendAsync(request);
    }

    private void SeedStories()
    {
        factory.Seed();
    }

    private HttpClient CreateClient(bool required = true, bool handleCookies = true, string? permitPerMinute = null)
    {
        var configured = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Session:Required", required.ToString());
            builder.UseSetting("Session:Lifetime", "00:30:00");
            builder.UseSetting("Session:SigningKey", "a-test-signing-key-with-32-chars!!");
            if (permitPerMinute is not null)
            {
                builder.UseSetting("RateLimit:PermitPerMinute", permitPerMinute);
            }

            builder.UseSetting("HumanVerification:SiteKey", "the-site");
            builder.UseSetting("HumanVerification:SecretKey", "the-secret");
            builder.ConfigureServices(services =>
            {
                services.AddSingleton<TimeProvider>(time);
                services.AddHttpClient(TurnstileVerifier.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => cloudflare);
            });
        });
        return configured.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = handleCookies });
    }

    private sealed class MutableTime : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UtcNow;

        public override DateTimeOffset GetUtcNow()
        {
            return Now;
        }
    }
}

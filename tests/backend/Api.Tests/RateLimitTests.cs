using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using NewsFeed.Common;
using NewsFeed.Managers;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the rate limiter on the API and the health endpoint.
/// </summary>
public class RateLimitTests
{
    private const string Stories = "/api/v1/stories";
    private const string OneClient = "203.0.113.9";

    /// <summary>
    /// Checks that the request over the limit gets 429 with the retry, problem, and no-store headers.
    /// </summary>
    [Fact]
    public async Task LimitIsHit()
    {
        using var factory = Create(("RateLimit:PermitPerMinute", "3"));
        using var client = factory.CreateClient();

        await GetManyAsync(client, Stories, OneClient, 3);
        using var response = await GetAsync(client, Stories, OneClient);

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.True(int.Parse(response.Headers.GetValues("Retry-After").Single(), System.Globalization.CultureInfo.InvariantCulture) > 0);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("no-store", response.Headers.CacheControl?.ToString());
    }

    /// <summary>
    /// Checks that the 429 answer has the security headers.
    /// </summary>
    [Fact]
    public async Task LimitAnswerHasTheSecurityHeaders()
    {
        using var factory = Create(("RateLimit:PermitPerMinute", "1"));
        using var client = factory.CreateClient();

        await GetManyAsync(client, Stories, OneClient, 1);
        using var response = await GetAsync(client, Stories, OneClient);

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal("nosniff", Assert.Single(response.Headers.GetValues("X-Content-Type-Options")));
        Assert.NotEmpty(Assert.Single(response.Headers.GetValues("Content-Security-Policy")));
    }

    /// <summary>
    /// Checks that two addresses each get their own count.
    /// </summary>
    [Fact]
    public async Task TwoAddressesCountApart()
    {
        using var factory = Create(("RateLimit:PermitPerMinute", "3"));
        using var client = factory.CreateClient();

        await GetManyAsync(client, Stories, "203.0.113.1", 3);
        using var blocked = await GetAsync(client, Stories, "203.0.113.1");
        var second = await GetManyAsync(client, Stories, "203.0.113.2", 3);

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        Assert.All(second, status => Assert.Equal(HttpStatusCode.OK, status));
    }

    /// <summary>
    /// Checks that /health has no limit.
    /// </summary>
    [Fact]
    public async Task HealthIsExempt()
    {
        using var factory = Create(("RateLimit:PermitPerMinute", "1"));
        using var client = factory.CreateClient();

        var statuses = await GetManyAsync(client, "/health", OneClient, 20);

        Assert.All(statuses, status => Assert.Equal(HttpStatusCode.OK, status));
    }

    /// <summary>
    /// Checks that a path below /health has the limit.
    /// </summary>
    [Fact]
    public async Task PathBelowHealthIsLimited()
    {
        using var factory = Create(("RateLimit:StaticPermitPerMinute", "1"));
        using var client = factory.CreateClient();

        await GetManyAsync(client, "/health/x", OneClient, 1);
        using var blocked = await GetAsync(client, "/health/x", OneClient);

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
    }

    /// <summary>
    /// Checks that a forged forwarded header does not give a new count.
    /// </summary>
    [Fact]
    public async Task ForgedHeaderDoesNotEscapeLimit()
    {
        using var factory = Create(("RateLimit:PermitPerMinute", "3"));
        using var client = factory.CreateClient();

        var statuses = new List<HttpStatusCode>();
        for (var n = 1; n <= 3; n++)
        {
            var forged = $"10.0.0.{n}, {OneClient}";
            if (n % 2 == 1)
            {
                forged = $"spoof-{n}, {OneClient}";
            }

            using var response = await GetAsync(client, Stories, forged);
            statuses.Add(response.StatusCode);
        }

        using var blocked = await GetAsync(client, Stories, "10.0.0.4, " + OneClient);

        Assert.All(statuses, status => Assert.Equal(HttpStatusCode.OK, status));
        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
    }

    /// <summary>
    /// Checks that an address with a port counts as the same client as the address alone.
    /// </summary>
    [Fact]
    public async Task AddressWithPortCountsAsSameClient()
    {
        using var factory = Create(("RateLimit:PermitPerMinute", "3"));
        using var client = factory.CreateClient();

        await GetManyAsync(client, Stories, "203.0.113.5:4000", 2);
        await GetManyAsync(client, Stories, "203.0.113.5", 1);
        using var blocked = await GetAsync(client, Stories, "203.0.113.5:4001");

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
    }

    /// <summary>
    /// Checks that no log message holds the client address.
    /// </summary>
    [Fact]
    public async Task LogsHoldNoClientAddress()
    {
        var provider = new ListLoggerProvider();
        using var factory = Create(("RateLimit:PermitPerMinute", "1")).WithWebHostBuilder(
            builder => builder.ConfigureServices(services => services.AddSingleton<ILoggerProvider>(provider)));
        using var client = factory.CreateClient();

        await GetManyAsync(client, Stories, "203.0.113.77", 1);
        using var blocked = await GetAsync(client, Stories, "203.0.113.77");

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        Assert.Contains(provider.Messages, message => message.Contains("Rate limit exceeded"));
        Assert.DoesNotContain(provider.Messages, message => message.Contains("203.0.113.77"));
    }

    /// <summary>
    /// Checks that a limit of zero stops the app on start.
    /// </summary>
    /// <param name="key">The name of the limit setting.</param>
    [Theory]
    [InlineData("RateLimit:PermitPerMinute")]
    [InlineData("RateLimit:StaticPermitPerMinute")]
    public void ZeroLimitFailsOnStart(string key)
    {
        using var factory = Create((key, "0"));

        var error = Assert.Throws<OptionsValidationException>(() => factory.CreateClient());

        Assert.Contains("RateLimit options are not valid", Assert.Single(error.Failures));
    }

    private static WebApplicationFactory<Program> Create(params (string Key, string Value)[] settings)
    {
        var factory = new TestApiFactory();
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(OnePage());
        return factory.WithWebHostBuilder(builder =>
        {
            foreach (var (key, value) in settings)
            {
                builder.UseSetting(key, value);
            }
        });
    }

    private static GetStoriesResult OnePage()
    {
        return new GetStoriesResult
        {
            Page = new StoriesPage
            {
                Stories =
                [
                    new Story
                    {
                        Id = "1",
                        Rank = 1,
                        Title = "Rust is great",
                        Url = null,
                        Author = "ann",
                        Time = DateTimeOffset.UnixEpoch,
                        Points = 0,
                        CommentCount = 0,
                        DiscussionUrl = "https://news.ycombinator.com/item?id=1",
                    },
                ],
                Total = 1,
                PageCount = 1,
                Page = 1,
                PageSize = 10,
                UpdatedAt = DateTimeOffset.UnixEpoch,
                IsStale = false,
            },
        };
    }

    private static HttpRequestMessage Request(string path, string forwardedFor)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.TryAddWithoutValidation("X-Forwarded-For", forwardedFor);
        return request;
    }

    private static async Task<HttpResponseMessage> GetAsync(HttpClient client, string path, string forwardedFor)
    {
        using var request = Request(path, forwardedFor);
        return await client.SendAsync(request);
    }

    private static async Task<List<HttpStatusCode>> GetManyAsync(HttpClient client, string path, string forwardedFor, int count)
    {
        var statuses = new List<HttpStatusCode>();
        for (var n = 0; n < count; n++)
        {
            using var response = await GetAsync(client, path, forwardedFor);
            statuses.Add(response.StatusCode);
        }

        return statuses;
    }
}

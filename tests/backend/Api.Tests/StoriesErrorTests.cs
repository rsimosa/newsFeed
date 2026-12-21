using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using NewsFeed.Common;
using NewsFeed.Accessors;
using NSubstitute;
using NSubstitute.ExceptionExtensions;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the error answers, the unserved versions, and the compression of the stories API with a fake accessor.
/// </summary>
public sealed class StoriesErrorTests : IDisposable
{
    private readonly TestApiFactory factory = new();

    /// <summary>
    /// Deletes the app.
    /// </summary>
    public void Dispose()
    {
        factory.Dispose();
    }

    /// <summary>
    /// Checks that a value that is not valid gives 400 with the field in errors.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ValueNotValidReturns400WithTheField()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories?page=0");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("The page must be between 1 and 42949672.", body.RootElement.GetProperty("errors").GetProperty("page")[0].GetString());
    }

    /// <summary>
    /// Checks that an unavailable service gives 503 with Retry-After.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnavailableServiceReturns503()
    {
        factory.Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>())
            .ThrowsAsync(new NewsFeedException("empty"));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal(TimeSpan.FromSeconds(5), response.Headers.RetryAfter?.Delta);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    /// <summary>
    /// Checks that another exception gives 500 without the message or the stack trace.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnexpectedErrorReturns500WithoutDetails()
    {
        factory.Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>())
            .ThrowsAsync(new InvalidOperationException("secret detail"));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Contains("An error happened.", body);
        Assert.DoesNotContain("secret detail", body);
        Assert.DoesNotContain("at NewsFeed", body);
    }

    /// <summary>
    /// Checks that a 503 answer writes a warning to the log.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnavailableServiceIsLogged()
    {
        var logs = new ListLoggerProvider();
        factory.Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>())
            .ThrowsAsync(new NewsFeedException("empty"));
        using var client = Logged(logs).CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Contains(logs.Messages, message => message.StartsWith("Warning: A service is not available.", StringComparison.Ordinal));
    }

    /// <summary>
    /// Checks that a 500 answer writes an error to the log.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnexpectedErrorIsLogged()
    {
        var logs = new ListLoggerProvider();
        factory.Accessor.GetStoriesAsync(Arg.Any<GetFeedStoriesCriteria>())
            .ThrowsAsync(new InvalidOperationException("secret detail"));
        using var client = Logged(logs).CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Contains(logs.Messages, message => message.StartsWith("Error: Request failed with an unexpected error.", StringComparison.Ordinal));
    }

    /// <summary>
    /// Checks that an unknown version and a missing version are not served.
    /// </summary>
    /// <param name="path">The request path.</param>
    [Theory]
    [InlineData("/api/v2/stories")]
    [InlineData("/api/stories")]
    public async Task UnsupportedVersionIsNotServed(string path)
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(path);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    /// <summary>
    /// Checks that a client that accepts gzip gets a gzip body.
    /// </summary>
    [Fact]
    public async Task GzipIsUsedWhenAccepted()
    {
        factory.Seed(TestApiFactory.CreateStory(1, "Rust is great", null, "ann", DateTimeOffset.UnixEpoch));
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/stories");
        request.Headers.AcceptEncoding.ParseAdd("gzip");

        using var response = await client.SendAsync(request);

        Assert.Contains("gzip", response.Content.Headers.ContentEncoding);
    }

    private WebApplicationFactory<Program> Logged(ListLoggerProvider logs)
    {
        return factory.WithWebHostBuilder(builder => builder.ConfigureServices(services => services.AddSingleton<ILoggerProvider>(logs)));
    }
}

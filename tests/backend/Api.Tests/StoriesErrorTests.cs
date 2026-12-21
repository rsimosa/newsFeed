using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using NewsFeed.Common;
using NewsFeed.Managers;
using NSubstitute;
using NSubstitute.ExceptionExtensions;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the error answers of the stories API with a fake manager.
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
        var errors = new Dictionary<string, string[]> { ["page"] = ["The page must be 1 or more."] };
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>())
            .ThrowsAsync(new RequestNotValidException(errors));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("The page must be 1 or more.", body.RootElement.GetProperty("errors").GetProperty("page")[0].GetString());
    }

    /// <summary>
    /// Checks that an unavailable service gives 503 with Retry-After.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnavailableServiceReturns503()
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>())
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
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>())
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
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>())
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
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>())
            .ThrowsAsync(new InvalidOperationException("secret detail"));
        using var client = Logged(logs).CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Contains(logs.Messages, message => message.StartsWith("Error: Request failed with an unexpected error.", StringComparison.Ordinal));
    }

    private WebApplicationFactory<Program> Logged(ListLoggerProvider logs)
    {
        return factory.WithWebHostBuilder(builder => builder.ConfigureServices(services => services.AddSingleton<ILoggerProvider>(logs)));
    }
}

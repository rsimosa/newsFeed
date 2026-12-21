using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using NewsFeed.Common;
using NewsFeed.Managers;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the session endpoint and for the stories route with no session.
/// </summary>
public sealed class SessionTests : IDisposable
{
    private const string StoriesUrl = "/api/v1/stories";
    private const string SessionUrl = "/api/v1/session";
    private readonly TestApiFactory factory = new();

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
    /// A request with another method goes to the next step.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OtherMethodGoesToTheNextStep()
    {
        using var client = factory.CreateClient();

        using var response = await client.PostAsync(SessionUrl, null);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}

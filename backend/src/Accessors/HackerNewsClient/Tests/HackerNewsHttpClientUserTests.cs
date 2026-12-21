using NewsFeed.Utilities;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the read of a user by the Hacker News client.
/// </summary>
public class HackerNewsHttpClientUserTests
{
    private sealed class RecordingHttpClient : IHttpClient
    {
        public HttpGetRequest? Request { get; private set; }

        public Task<T?> GetAsync<T>(HttpGetRequest request)
        {
            Request = request;
            return Task.FromResult(default(T));
        }

        public Task<T?> PostAsync<T>(HttpPostRequest request)
        {
            throw new NotSupportedException();
        }
    }

    /// <summary>
    /// The client reads user/pg.json with the limit and the token of the caller.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UserPathHoldsTheName()
    {
        var http = new RecordingHttpClient();
        using var source = new CancellationTokenSource();

        await new HackerNewsHttpClient(http).GetUserAsync("pg", 123, source.Token);

        Assert.Equal("user/pg.json", http.Request!.Path);
        Assert.Equal(123, http.Request.MaxBytes);
        Assert.Equal(source.Token, http.Request.Cancellation);
    }

    /// <summary>
    /// The client escapes the name, so a name cannot change the path or add a query.
    /// </summary>
    /// <param name="id">The name.</param>
    /// <param name="path">The expected path.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("a/b", "user/a%2Fb.json")]
    [InlineData("a b", "user/a%20b.json")]
    [InlineData("a?x=1", "user/a%3Fx%3D1.json")]
    [InlineData("../item", "user/..%2Fitem.json")]
    [InlineData("a_b-C9", "user/a_b-C9.json")]
    public async Task NameIsEscaped(string id, string path)
    {
        var http = new RecordingHttpClient();

        await new HackerNewsHttpClient(http).GetUserAsync(id, 1, CancellationToken.None);

        Assert.Equal(path, http.Request!.Path);
    }
}

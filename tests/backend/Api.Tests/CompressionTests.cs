using NewsFeed.Common;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the response compression of the API.
/// </summary>
public sealed class CompressionTests : IDisposable
{
    private static readonly DateTimeOffset Start = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    private readonly TestApiFactory factory = new();

    /// <summary>
    /// Seeds one story.
    /// </summary>
    public CompressionTests()
    {
        factory.FetchedAt = Start;
        factory.Seed(TestApiFactory.CreateStory(1, "One", null, "ann", Start));
    }

    /// <inheritdoc />
    public void Dispose()
    {
        factory.Dispose();
    }

    /// <summary>
    /// The server picks the encoding by the order of its providers, and Brotli comes before gzip.
    /// </summary>
    /// <param name="acceptEncoding">The Accept-Encoding header of the request.</param>
    /// <param name="expected">The encoding of the answer.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("br, gzip", "br")]
    [InlineData("gzip, br", "br")]
    [InlineData("gzip", "gzip")]
    public async Task TheAnswerUsesTheBestEncodingTheClientAccepts(string acceptEncoding, string expected)
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/stories");
        request.Headers.AcceptEncoding.ParseAdd(acceptEncoding);

        using var response = await client.SendAsync(request);

        Assert.Equal(expected, Assert.Single(response.Content.Headers.ContentEncoding));
    }
}

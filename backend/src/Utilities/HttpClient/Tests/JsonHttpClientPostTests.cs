using NewsFeed.Common;
using System.Net.Http;

namespace NewsFeed.Utilities.Tests;

/// <summary>
/// Tests for sending a JSON body through the generic client.
/// </summary>
public class JsonHttpClientPostTests
{
    private const int Limit = 65536;

    /// <summary>
    /// The client sends the body as JSON with the POST method and parses the answer.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PostSendsTheBodyAsJsonAndParsesTheAnswer()
    {
        var handler = FakeHttpMessageHandler.Json("[7,8]");

        var ids = await TestClients.Create(handler).PostAsync<long[]>(new HttpPostRequest
        {
            Path = "lookup",
            Body = new { Name = "rust" },
            MaxBytes = Limit,
        });

        Assert.NotNull(ids);
        Assert.Equal([7L, 8L], ids);
        var request = Assert.Single(handler.Requests);
        Assert.Equal(HttpMethod.Post, request.Method);
        Assert.Equal("/v0/lookup", request.RequestUri?.AbsolutePath);
        Assert.Equal("application/json", request.Content?.Headers.ContentType?.MediaType);
    }

    /// <summary>
    /// An answer above the limit throws.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PostWithAnOversizeAnswerThrows()
    {
        var client = TestClients.Create(FakeHttpMessageHandler.Json("[1,2,3,4,5,6,7,8,9]"));

        await Assert.ThrowsAsync<NewsFeedException>(() => client.PostAsync<long[]>(new HttpPostRequest
        {
            Path = "lookup",
            Body = new { },
            MaxBytes = 10,
        }));
    }
}

using NewsFeed.Common;
namespace NewsFeed.Utilities.Tests;

/// <summary>
/// Tests for reading a JSON list through the client.
/// </summary>
public class JsonHttpClientListTests
{
    private const int ListLimit = 65536;

    /// <summary>
    /// The client asks for the path below the base address.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ClientAsksForThePathBelowTheBaseAddress()
    {
        var handler = FakeHttpMessageHandler.Json("[3,2,1]");

        var ids = await TestClients.Create(handler).GetAsync<long[]>(new HttpGetRequest
        {
            Path = "topstories.json",
            MaxBytes = ListLimit,
        });

        Assert.NotNull(ids);
        Assert.Equal([3L, 2L, 1L], ids);
        var request = Assert.Single(handler.Requests);
        Assert.Equal("/v0/topstories.json", request.RequestUri?.AbsolutePath);
    }

    /// <summary>
    /// A JSON null body gives null.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task JsonNullGivesNull()
    {
        var ids = await TestClients.Create(FakeHttpMessageHandler.Json("null")).GetAsync<long[]>(new HttpGetRequest
        {
            Path = "topstories.json",
            MaxBytes = ListLimit,
        });

        Assert.Null(ids);
    }
}

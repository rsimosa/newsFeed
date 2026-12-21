using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the size limits and the item limits of the stories accessor.
/// </summary>
public class StoriesAccessorLimitsTests
{
    private static string Item(string extra = "", string by = "\"by\":\"ann\",")
    {
        return $$"""{"id":1,"type":"story",{{by}}"time":1700000000,"title":"Hello"{{extra}}}""";
    }

    private static string ItemOfSize(long id)
    {
        if (id == 1)
        {
            return FakeHttpMessageHandler.ItemJson(id, new string('a', 300));
        }

        return FakeHttpMessageHandler.ItemJson(id);
    }

    private static async Task<Story> GetOneAsync(string body, Dictionary<string, string?>? settings = null)
    {
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[1]", _ => body), settings);
        return Assert.Single(snapshot.Stories);
    }

    /// <summary>
    /// An item above the size limit is skipped.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OversizeItemIsSkipped()
    {
        var snapshot = await AccessorHost.LoadAsync(
            FakeHttpMessageHandler.Feed("[1,2]", ItemOfSize),
            new() { ["Stories:MaxItemBytes"] = "200" });

        Assert.Equal(["2"], snapshot.Stories.Select(story => story.Id));
    }

    /// <summary>
    /// An item without an author gets an empty author.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ItemWithoutAuthorGetsEmptyAuthor()
    {
        var story = await GetOneAsync(Item(by: ""));

        Assert.Equal("", story.Author);
    }

    /// <summary>
    /// A URL as long as the limit is kept and a longer URL is dropped.
    /// </summary>
    /// <param name="url">The item URL.</param>
    /// <param name="expected">The URL of the story, or null when it is dropped.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("https://e.co/a", "https://e.co/a")]
    [InlineData("https://e.co/ab", null)]
    public async Task UrlLongerThanTheLimitIsDropped(string url, string? expected)
    {
        var story = await GetOneAsync(Item($",\"url\":\"{url}\""), new() { ["Stories:MaxUrlLength"] = "14" });

        Assert.Equal(expected, story.Url);
    }

    /// <summary>
    /// Only an absolute HTTP or HTTPS URL is kept.
    /// </summary>
    /// <param name="url">The item URL.</param>
    /// <param name="expected">The URL of the story, or null when it is dropped.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("http://example.com/a", "http://example.com/a")]
    [InlineData("https://example.com/a", "https://example.com/a")]
    [InlineData("ftp://example.com/a", null)]
    [InlineData("javascript:alert(1)", null)]
    [InlineData("/relative/path", null)]
    [InlineData("not a url", null)]
    public async Task OnlyWebUrlsAreKept(string url, string? expected)
    {
        var story = await GetOneAsync(Item($",\"url\":\"{url}\""));

        Assert.Equal(expected, story.Url);
    }
}

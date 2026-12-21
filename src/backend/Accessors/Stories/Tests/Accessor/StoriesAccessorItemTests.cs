using System.Net;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for reading items through the stories accessor.
/// </summary>
public class StoriesAccessorItemTests
{
    private const string GoodItem = """{"id":2,"type":"story","by":"bob","time":1700000000,"title":"Good"}""";

    private static async Task<Story> GetOneAsync(string body)
    {
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[1]", _ => body));
        return Assert.Single(snapshot.Stories);
    }

    private static string ItemBody(long id, string unwanted)
    {
        if (id == 1)
        {
            return unwanted;
        }

        return GoodItem;
    }

    private static async Task<IReadOnlyList<Story>> GetSkippedAsync(string body)
    {
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[1,2]", id => ItemBody(id, body)));
        return snapshot.Stories;
    }

    /// <summary>
    /// A job item is kept as a story of the feed.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task JobItemIsKept()
    {
        var story = await GetOneAsync("""{"id":1,"type":"job","by":"ann","time":1700000000,"title":"Hiring"}""");

        Assert.Equal("1", story.Id);
    }

    /// <summary>
    /// A normal item maps to a story with all fields.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task NormalItemMapsToStory()
    {
        var story = await GetOneAsync("""{"id":1,"type":"story","by":"ann","time":1700000000,"title":"Hello","url":"https://example.com/a","text":"<b>x</b>","score":42,"descendants":7}""");

        Assert.Equal("1", story.Id);
        Assert.Equal(1, story.Rank);
        Assert.Equal("Hello", story.Title);
        Assert.Equal("https://example.com/a", story.Url);
        Assert.Equal("ann", story.Author);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1700000000), story.Time);
        Assert.Equal(42, story.Points);
        Assert.Equal(7, story.CommentCount);
        Assert.Equal("https://news.ycombinator.com/item?id=1", story.DiscussionUrl);
        Assert.Equal("x", story.Text);
        Assert.False(story.IsTrending);
    }

    /// <summary>
    /// An item without a URL gives a story with no URL.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ItemWithoutUrlHasNullUrl()
    {
        var story = await GetOneAsync("""{"id":1,"type":"story","by":"ann","time":1700000000,"title":"Hello"}""");

        Assert.Null(story.Url);
        Assert.Null(story.Text);
        Assert.Equal("Hello", story.Title);
        Assert.Equal("ann", story.Author);
    }

    /// <summary>
    /// A title of 300 characters is kept and a longer title is cut to 300 characters.
    /// </summary>
    /// <param name="length">The length of the title.</param>
    /// <param name="expected">The expected length.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(300, 300)]
    [InlineData(301, 300)]
    public async Task TitleIsCutAtTheLimit(int length, int expected)
    {
        var title = new string('a', length);
        var story = await GetOneAsync($$"""{"id":1,"type":"story","by":"ann","time":1700000000,"title":"{{title}}"}""");

        Assert.Equal(expected, story.Title.Length);
    }

    /// <summary>
    /// A null body, a deleted item, a dead item, a comment, a poll option, an item without a title, and an item that is not valid JSON are skipped.
    /// </summary>
    /// <param name="body">The item JSON.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("null")]
    [InlineData("""{"id":1,"type":"story","time":1,"title":"T","deleted":true}""")]
    [InlineData("""{"id":1,"type":"story","time":1,"title":"T","dead":true}""")]
    [InlineData("""{"id":1,"type":"comment","time":1,"title":"T"}""")]
    [InlineData("""{"id":1,"type":"pollopt","time":1,"title":"T","poll":5}""")]
    [InlineData("""{"id":1,"type":"story","time":1}""")]
    [InlineData("""{"id":1,"type":"story","time":1,"title":"  "}""")]
    [InlineData("{")]
    public async Task UnwantedItemsAreSkipped(string body)
    {
        var stories = await GetSkippedAsync(body);

        Assert.Equal(["2"], stories.Select(story => story.Id));
    }

    /// <summary>
    /// A failed item is skipped, the other stories stay, and a warning names the item.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailedItemIsSkippedAndLogged()
    {
        var logs = new ListLoggerProvider();
        var handler = new FakeHttpMessageHandler((request, _) =>
        {
            var status = HttpStatusCode.OK;
            if (FakeHttpMessageHandler.IsItem(request) && FakeHttpMessageHandler.ItemId(request) == 2)
            {
                status = HttpStatusCode.NotFound;
            }

            var body = "[1,2,3]";
            if (FakeHttpMessageHandler.IsItem(request))
            {
                body = FakeHttpMessageHandler.ItemJson(FakeHttpMessageHandler.ItemId(request));
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(status, body));
        });
        using var host = new AccessorHost(handler, logs: logs);

        var snapshot = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(["1", "3"], snapshot.Stories.Select(story => story.Id));
        Assert.Contains("Warning: Story 2 could not be loaded and is left out.", logs.Messages);
    }

    /// <summary>
    /// A feed whose items all fail throws.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedWhereEveryItemFailsThrows()
    {
        var handler = new FakeHttpMessageHandler((request, _) =>
        {
            if (FakeHttpMessageHandler.IsItem(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.NotFound));
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, "[1,2]"));
        });
        using var host = new AccessorHost(handler);

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetSnapshotAsync(FeedKind.Top));

        var inner = Assert.IsType<NewsFeedException>(error.InnerException);
        Assert.Equal("No story of the feed could be loaded.", inner.Message);
    }

    /// <summary>
    /// A feed whose items are all unwanted also throws, because no story could be loaded.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedWhereEveryItemIsUnwantedThrows()
    {
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[1,2]", _ => "null"));

        await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetSnapshotAsync(FeedKind.Top));
    }

    /// <summary>
    /// A canceled request is not hidden as a skipped item.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CanceledRequestThrows()
    {
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[1,2]"));
        using var source = new CancellationTokenSource();
        await source.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => host.Accessor.GetSnapshotAsync(FeedKind.Top, source.Token));
    }

    /// <summary>
    /// A story that was loaded is read from the cache by the next feed call.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task LoadedItemsAreCached()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2]");
        using var host = new AccessorHost(handler);
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        var second = await host.Accessor.GetSnapshotAsync(FeedKind.Best);

        Assert.Equal(2, second.Stories.Count);
        Assert.Equal(2, handler.ItemRequests().Count);
    }

    /// <summary>
    /// The result keeps the order of the list and never runs more requests than the limit.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ResultFollowsListOrderAndConcurrencyIsLimited()
    {
        var inFlight = 0;
        var maxInFlight = 0;
        var ids = Enumerable.Range(1, 30).Select(i => (long)i).ToList();
        var handler = new FakeHttpMessageHandler(async (request, token) =>
        {
            if (!FakeHttpMessageHandler.IsItem(request))
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, "[" + string.Join(',', ids) + "]");
            }

            var now = Interlocked.Increment(ref inFlight);
            int seen;
            while (now > (seen = Volatile.Read(ref maxInFlight)) && Interlocked.CompareExchange(ref maxInFlight, now, seen) != seen)
            {
            }

            var id = FakeHttpMessageHandler.ItemId(request);
            await Task.Delay(TimeSpan.FromMilliseconds(id % 3 * 15), token);
            Interlocked.Decrement(ref inFlight);
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.ItemJson(id));
        });
        using var host = new AccessorHost(handler, new() { ["Stories:MaxConcurrency"] = "3" });

        var snapshot = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(ids.Select(id => id.ToString(System.Globalization.CultureInfo.InvariantCulture)), snapshot.Stories.Select(story => story.Id));
        Assert.InRange(maxInFlight, 2, 3);
    }
}

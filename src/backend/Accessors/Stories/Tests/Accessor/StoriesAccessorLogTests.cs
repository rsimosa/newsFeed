using System.Net;
using Microsoft.Extensions.Time.Testing;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the log lines that the stories accessor writes for a cache miss, a cache hit and a kept value.
/// </summary>
public class StoriesAccessorLogTests
{
    private static readonly Dictionary<string, string?> ShortFreshTime = new() { ["Stories:FreshFor"] = "00:00:00.050" };

    /// <summary>
    /// A feed that loads writes the miss line with the counts, and a feed that is kept writes the hit line.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedWritesAMissLineThenAHitLine()
    {
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(FakeHttpMessageHandler.Feed("[1,2]"), logs: logs);

        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Single(logs.Messages, message => message.StartsWith("Information: Feed Top: cache miss. Loaded 2 stories with 2 item requests in ", StringComparison.Ordinal));
        Assert.DoesNotContain(logs.Messages, message => message.Contains("cache hit", StringComparison.Ordinal));

        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Single(logs.Messages, "Information: feed:Top: cache hit.");
    }

    /// <summary>
    /// A kept value that is served after a failed reload writes a warning and no hit line.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task KeptValueServedAfterAFailureWritesAWarningAndNoHitLine()
    {
        var down = false;
        var logs = new ListLoggerProvider();
        var handler = new FakeHttpMessageHandler((request, _) => Task.FromResult(Answer(request, down)));
        using var host = new AccessorHost(handler, ShortFreshTime, logs);
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        await accessor.GetSnapshotAsync(FeedKind.Top);
        down = true;
        time.Advance(TimeSpan.FromMilliseconds(100));

        await accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Single(logs.Messages, message => message.StartsWith("Warning: feed:Top: the fetch failed. Serving the kept value, 00:00:00.1000000 old.", StringComparison.Ordinal));
        Assert.DoesNotContain(logs.Messages, message => message.Contains("cache hit", StringComparison.Ordinal));
    }

    private static HttpResponseMessage Answer(HttpRequestMessage request, bool down)
    {
        if (down)
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError);
        }

        if (FakeHttpMessageHandler.IsUpdates(request))
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates);
        }

        if (FakeHttpMessageHandler.IsItem(request))
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.ItemJson(FakeHttpMessageHandler.ItemId(request)));
        }

        return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHnData.ListBody(FakeHnData.Range(1, 3)));
    }
}

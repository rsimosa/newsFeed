using System.Net;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the warm-up of the stories accessor.
/// </summary>
public class StoriesAccessorWarmUpTests
{
    /// <summary>
    /// The warm-up loads every feed one time.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task WarmUpLoadsEveryFeedOneTime()
    {
        var handler = FakeHttpMessageHandler.Feed("[]");
        using var host = new AccessorHost(handler);

        await host.Accessor.WarmUpAsync(CancellationToken.None);

        Assert.Equal(Enum.GetValues<FeedKind>().Length, handler.ListRequests());
    }

    /// <summary>
    /// A warm-up that is cancelled ends without an error and writes no warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CancelledWarmUpEndsWithoutAWarning()
    {
        using var source = new CancellationTokenSource();
        var handler = new FakeHttpMessageHandler(async (request, token) =>
        {
            await source.CancelAsync();
            await Task.Delay(Timeout.Infinite, token);
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK);
        });
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(handler, logs: logs);

        await host.Accessor.WarmUpAsync(source.Token);

        Assert.DoesNotContain(logs.Messages, message => message.StartsWith("Warning", StringComparison.Ordinal));
    }

    /// <summary>
    /// A feed that fails is logged as a warning, and the feeds after it still load.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailingFeedIsLoggedAndTheNextFeedsStillLoad()
    {
        var good = FakeHttpMessageHandler.Feed("[]");
        var handler = new FakeHttpMessageHandler((request, token) =>
        {
            if (request.RequestUri!.AbsolutePath.EndsWith("newstories.json", StringComparison.Ordinal))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError));
            }

            return new HttpMessageInvoker(good).SendAsync(request, token);
        });
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(handler, logs: logs);

        await host.Accessor.WarmUpAsync(CancellationToken.None);

        Assert.Equal(Enum.GetValues<FeedKind>().Length, handler.ListRequests());
        Assert.Single(logs.Messages, message => message.StartsWith("Warning: Feed New:", StringComparison.Ordinal));
        Assert.Contains("Warning: New: the warm-up failed. The feed loads on its first request.", logs.Messages);
    }
}

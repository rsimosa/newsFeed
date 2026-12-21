using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the cache of the stories accessor with many callers.
/// </summary>
public class StoriesAccessorFreshnessTests
{
    /// <summary>
    /// A fresh snapshot is returned without a request.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FreshSnapshotIsReturnedWithoutCallingTheClient()
    {
        var handler = FakeHttpMessageHandler.Feed(FakeHnData.ListBody(FakeHnData.Range(1, 3)));
        using var host = new AccessorHost(handler);
        var first = await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        handler.Requests.Clear();

        var second = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Same(first, second);
        Assert.Empty(handler.Requests);
    }

    /// <summary>
    /// A thousand parallel calls on an empty cache share one list request, and each item is requested one time.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ThousandParallelCallsShareOneFeedLoad()
    {
        var handler = FakeHttpMessageHandler.HoldList(FakeHnData.ListBody(FakeHnData.Range(1, 5)), out var arrived, out var release);
        using var host = new AccessorHost(handler);

        var calls = await StartParallelCallsAsync(() => host.Accessor.GetSnapshotAsync(FeedKind.Top), 1000);
        await TestWait.WithinAsync(arrived);
        release.SetResult();
        var results = await Task.WhenAll(calls);

        Assert.All(results, result => Assert.Same(results[0], result));
        Assert.Equal(1, handler.ListRequests());
        Assert.Equal(FakeHnData.Range(1, 5), handler.ItemRequests().Order());
    }

    private static async Task<List<Task<T>>> StartParallelCallsAsync<T>(Func<Task<T>> call, int count)
    {
        var starters = Enumerable.Range(0, count)
            .Select(_ => Task.Factory.StartNew(call, CancellationToken.None, TaskCreationOptions.None, TaskScheduler.Default))
            .ToList();
        var calls = await Task.WhenAll(starters);
        return calls.ToList();
    }
}

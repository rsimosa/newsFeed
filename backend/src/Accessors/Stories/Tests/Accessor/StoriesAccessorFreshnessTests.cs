using System.Net;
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

    /// <summary>
    /// A thousand parallel calls for the comments of one story read the story one time.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ThousandParallelCallsShareOneCommentsLoad()
    {
        var arrival = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var handler = new FakeHttpMessageHandler(async (request, token) =>
        {
            var id = FakeHttpMessageHandler.ItemId(request);
            if (id != 100)
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, CommentBody(id));
            }

            arrival.TrySetResult();
            await gate.Task.WaitAsync(token);
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, """{"id":100,"type":"story","by":"ann","time":1700000000,"title":"Hello","kids":[1,2]}""");
        });
        using var host = new AccessorHost(handler);

        var calls = await StartParallelCallsAsync(() => host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = 100,
            Limit = 3,
        }), 1000);
        await TestWait.WithinAsync(arrival.Task);
        gate.SetResult();
        var results = await Task.WhenAll(calls);

        Assert.All(results, result => Assert.Same(results[0].Comments, result.Comments));
        Assert.Equal(2, results[0].Comments.Count);
        Assert.Equal([1L, 2L, 100L], handler.ItemRequests().Order());
    }

    /// <summary>
    /// The comments of two stories load at the same time, so one story does not wait for the other.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CommentsOfTwoStoriesLoadAtTheSameTime()
    {
        var bothArrived = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var pending = 0;
        var handler = new FakeHttpMessageHandler(async (request, token) =>
        {
            if (Interlocked.Increment(ref pending) == 2)
            {
                bothArrived.TrySetResult();
            }

            await release.Task.WaitAsync(token);
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.ItemJson(FakeHttpMessageHandler.ItemId(request)));
        });
        using var host = new AccessorHost(handler);

        var first = host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = 100,
            Limit = 3,
        });
        var second = host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = 200,
            Limit = 3,
        });
        await TestWait.WithinAsync(bothArrived.Task);
        release.SetResult();
        await TestWait.WithinAsync(first);
        await TestWait.WithinAsync(second);

        Assert.Equal([100L, 200L], handler.ItemRequests().Order());
    }

    private static string CommentBody(long id)
    {
        return $$"""{"id":{{id}},"type":"comment","by":"bob","time":1700000000,"text":"Nice"}""";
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

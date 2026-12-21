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
    /// The comments of a story write the miss line with the count, and then the hit line.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CommentsWriteAMissLineThenAHitLine()
    {
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(CommentsHandler(), logs: logs);

        await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = 100,
            Limit = 3,
        });

        Assert.Single(logs.Messages, message => message.StartsWith("Information: Comments of story 100: cache miss. Loaded 2 comments in ", StringComparison.Ordinal));
        Assert.DoesNotContain(logs.Messages, message => message.Contains("cache hit", StringComparison.Ordinal));

        await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = 100,
            Limit = 3,
        });

        Assert.Single(logs.Messages, "Information: comments:100:3: cache hit.");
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

    /// <summary>
    /// A story with an empty kids list gives an empty list, not an error.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task EmptyKidsListGivesAnEmptyList()
    {
        using var host = new AccessorHost(CommentsHandler("[]"));

        var comments = (await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = 100,
            Limit = 3,
        })).Comments;

        Assert.Empty(comments);
    }

    /// <summary>
    /// When every comment fails, the error names the reason.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task EveryCommentFailingNamesTheReason()
    {
        using var host = new AccessorHost(CommentsHandler(comment: _ => FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError)));

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = 100,
            Limit = 3,
        }));

        Assert.Equal("No comment of the story could be loaded.", error.InnerException?.Message);
    }

    private static FakeHttpMessageHandler CommentsHandler(string kids = "[1,2]", Func<long, HttpResponseMessage>? comment = null)
    {
        return new FakeHttpMessageHandler((request, _) =>
        {
            var id = FakeHttpMessageHandler.ItemId(request);
            if (id == 100)
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, $$"""{"id":100,"type":"story","by":"ann","time":1700000000,"title":"Hello","kids":{{kids}}}"""));
            }

            if (comment is not null)
            {
                return Task.FromResult(comment(id));
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, $$"""{"id":{{id}},"type":"comment","by":"bob","time":1700000000,"text":"Nice"}"""));
        });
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

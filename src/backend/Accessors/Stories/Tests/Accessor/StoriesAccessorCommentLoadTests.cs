using System.Net;
using Microsoft.Extensions.Time.Testing;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for reading the comments of a story through the stories accessor.
/// </summary>
public class StoriesAccessorCommentLoadTests
{
    private const long StoryId = 100;

    private static string CommentJson(long id, string text = "Nice", string extra = "")
    {
        return $$"""{"id":{{id}},"type":"comment","by":"bob","time":1700000000,"text":"{{text}}"{{extra}}}""";
    }

    private static FakeHttpMessageHandler Handler(string story, Func<long, HttpResponseMessage>? comment = null)
    {
        return new FakeHttpMessageHandler((request, _) =>
        {
            var id = FakeHttpMessageHandler.ItemId(request);
            if (id == StoryId)
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, story));
            }

            if (comment is null)
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, CommentJson(id)));
            }

            return Task.FromResult(comment(id));
        });
    }

    private static string StoryWithKids(string kids)
    {
        return $$"""{"id":100,"type":"story","by":"ann","time":1700000000,"title":"Hello","kids":{{kids}}}""";
    }

    /// <summary>
    /// The accessor returns the first comments up to the limit.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task AccessorReturnsTheFirstKidsUpToTheLimit()
    {
        var handler = Handler(StoryWithKids("[1,2,3,4,5]"));
        using var host = new AccessorHost(handler);

        var comments = (await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments;

        Assert.Equal(["1", "2", "3"], comments.Select(comment => comment.Id));
        Assert.Equal(4, handler.Calls);
    }

    /// <summary>
    /// A comment maps to all its fields.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CommentMapsToAllFields()
    {
        using var host = new AccessorHost(Handler(StoryWithKids("[1]"), id => FakeHttpMessageHandler.Reply(HttpStatusCode.OK, CommentJson(id, "<p>Hi &amp; <b>bye</b></p>"))));

        var comment = Assert.Single((await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments);

        Assert.Equal("1", comment.Id);
        Assert.Equal("bob", comment.Author);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1700000000), comment.Time);
        Assert.Equal("Hi & bye", comment.Text);
    }

    /// <summary>
    /// A comment text of 600 characters is kept, a longer text is cut to 600 characters, and the cut does not split a surrogate pair.
    /// </summary>
    /// <param name="length">The number of letters before the tail.</param>
    /// <param name="tail">The JSON text after the letters.</param>
    /// <param name="expected">The expected length.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(600, "", 600)]
    [InlineData(601, "", 600)]
    [InlineData(700, "", 600)]
    [InlineData(599, "\\ud83d\\ude00", 599)]
    public async Task CommentTextIsCutAtTheLimit(int length, string tail, int expected)
    {
        using var host = new AccessorHost(Handler(StoryWithKids("[1]"), id => FakeHttpMessageHandler.Reply(HttpStatusCode.OK, CommentJson(id, new string('a', length) + tail))));

        var comment = Assert.Single((await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments);

        Assert.Equal(expected, comment.Text.Length);
    }

    /// <summary>
    /// A comment without an author gets an empty author.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CommentWithoutAuthorGetsAnEmptyAuthor()
    {
        using var host = new AccessorHost(Handler(StoryWithKids("[1]"), id => FakeHttpMessageHandler.Reply(HttpStatusCode.OK, """{"id":1,"type":"comment","time":1700000000,"text":"Nice"}""")));

        var comment = Assert.Single((await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments);

        Assert.Equal(string.Empty, comment.Author);
    }

    /// <summary>
    /// A link in a comment keeps a space on each side, so the text around it does not join the address.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task LinkKeepsASpaceOnEachSide()
    {
        using var host = new AccessorHost(Handler(StoryWithKids("[1]"), id => FakeHttpMessageHandler.Reply(HttpStatusCode.OK, CommentJson(id, "see<a href=\\\"https://x.example\\\">here</a>now"))));

        var comment = Assert.Single((await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments);

        Assert.Equal("see https://x.example now", comment.Text);
    }

    /// <summary>
    /// A deleted, dead, other-type, or empty item is left out.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnwantedItemsAreLeftOut()
    {
        using var host = new AccessorHost(Handler(StoryWithKids("[1,2,3,4,5]"), id =>
        {
            var body = id switch
            {
                1 => CommentJson(id, extra: ",\"deleted\":true"),
                2 => CommentJson(id, extra: ",\"dead\":true"),
                3 => """{"id":3,"type":"story","by":"bob","time":1700000000,"text":"Nice"}""",
                4 => CommentJson(id, "<p> </p>"),
                _ => CommentJson(id),
            };
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, body);
        }));

        var comments = (await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 5,
        })).Comments;

        Assert.Equal("5", Assert.Single(comments).Id);
    }

    /// <summary>
    /// A story without kids gives an empty list and one request.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StoryWithoutKidsGivesEmptyList()
    {
        var handler = Handler("""{"id":100,"type":"story","by":"ann","time":1700000000,"title":"Hello"}""");
        using var host = new AccessorHost(handler);

        var comments = (await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments;

        Assert.Empty(comments);
        Assert.Equal(1, handler.Calls);
    }

    /// <summary>
    /// A deleted story gives an empty list.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task DeletedStoryGivesEmptyList()
    {
        using var host = new AccessorHost(Handler("""{"id":100,"deleted":true,"kids":[1]}"""));

        var comments = (await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments;

        Assert.Empty(comments);
    }

    /// <summary>
    /// A second call before 5 minutes pass makes no request.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SecondCallWithinFiveMinutesMakesNoRequest()
    {
        var time = new FakeTimeProvider();
        var handler = Handler(StoryWithKids("[1,2]"));
        using var host = new AccessorHost(handler);
        var accessor = host.CreateAccessor(time);
        await accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        });
        var calls = handler.Calls;

        time.Advance(TimeSpan.FromMinutes(5) - TimeSpan.FromSeconds(1));
        await accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        });

        Assert.Equal(calls, handler.Calls);
    }

    /// <summary>
    /// A call after 5 minutes fetches the comments again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CallAfterFiveMinutesFetchesTheCommentsAgain()
    {
        var time = new FakeTimeProvider();
        var handler = Handler(StoryWithKids("[1,2]"));
        using var host = new AccessorHost(handler);
        var accessor = host.CreateAccessor(time);
        await accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        });
        var calls = handler.Calls;

        time.Advance(TimeSpan.FromMinutes(5));
        await accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        });

        Assert.Equal(calls * 2, handler.Calls);
    }

    /// <summary>
    /// A comment that fails to load is skipped.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailedCommentIsSkipped()
    {
        using var host = new AccessorHost(Handler(StoryWithKids("[1,2]"), id =>
        {
            if (id == 1)
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.NotFound);
            }

            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, CommentJson(id));
        }));

        var comments = (await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments;

        Assert.Equal("2", Assert.Single(comments).Id);
    }

    /// <summary>
    /// A comment that fails to load writes a warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailedCommentWritesAWarning()
    {
        var handler = Handler(StoryWithKids("[1,2]"), id => FakeHttpMessageHandler.Reply(id == 1 ? HttpStatusCode.NotFound : HttpStatusCode.OK, CommentJson(id)));
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(handler, logs: logs);

        await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        });

        Assert.Contains("Warning: Comment 1 could not be loaded and is left out.", logs.Messages);
    }

    /// <summary>
    /// When every comment fails to load, the call throws and the failure is not kept for the next call.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task EveryCommentFailingThrowsAndIsNotCached()
    {
        var down = true;
        using var host = new AccessorHost(Handler(StoryWithKids("[1,2]"), id =>
        {
            if (down)
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError);
            }

            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, CommentJson(id));
        }));

        await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        }));
        down = false;
        var comments = (await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        })).Comments;

        Assert.Equal(["1", "2"], comments.Select(comment => comment.Id));
    }

    /// <summary>
    /// A story that fails to load writes a warning before the call throws.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailedStoryWritesAWarning()
    {
        var handler = new FakeHttpMessageHandler((_, _) => Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.NotFound)));
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(handler, logs: logs);

        await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 3,
        }));

        Assert.Single(logs.Messages, message => message.StartsWith("Warning: Comments of story 100:", StringComparison.Ordinal));
    }

    /// <summary>
    /// The comments keep the order of the kids and never run more requests than the limit.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CommentsFollowTheOrderOfTheKidsAndConcurrencyIsLimited()
    {
        var inFlight = 0;
        var maxInFlight = 0;
        var ids = Enumerable.Range(1, 30).Select(i => (long)i).ToList();
        var handler = new FakeHttpMessageHandler(async (request, token) =>
        {
            var id = FakeHttpMessageHandler.ItemId(request);
            if (id == StoryId)
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, StoryWithKids("[" + string.Join(',', ids) + "]"));
            }

            var now = Interlocked.Increment(ref inFlight);
            int seen;
            while (now > (seen = Volatile.Read(ref maxInFlight)) && Interlocked.CompareExchange(ref maxInFlight, now, seen) != seen)
            {
            }

            await Task.Delay(TimeSpan.FromMilliseconds(id % 3 * 15), token);
            Interlocked.Decrement(ref inFlight);
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, CommentJson(id));
        });
        using var host = new AccessorHost(handler, new() { ["Stories:MaxConcurrency"] = "3" });

        var comments = (await host.Accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = StoryId,
            Limit = 30,
        })).Comments;

        Assert.Equal(ids.Select(id => id.ToString(System.Globalization.CultureInfo.InvariantCulture)), comments.Select(comment => comment.Id));
        Assert.InRange(maxInFlight, 2, 3);
    }
}

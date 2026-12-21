using System.Net;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the polls and their options in the feed load of the stories accessor.
/// </summary>
public class StoriesAccessorPollTests
{
    private static string PollJson(string parts)
    {
        return $$"""{"id":1,"type":"poll","by":"ann","time":1700000000,"title":"Poll: Q?","score":3,"parts":{{parts}}}""";
    }

    private static string OptionJson(long id, int score = 0, string text = "Yes", string type = "pollopt", long poll = 1, string flags = "")
    {
        return $$"""{"id":{{id}},"type":"{{type}}","by":"bob","time":1700000000,"poll":{{poll}},"score":{{score}},"text":"{{text}}"{{flags}}}""";
    }

    private static FakeHttpMessageHandler PollFeed(string parts, Func<long, string> option, Func<HttpResponseMessage>? updates = null)
    {
        return FakeHttpMessageHandler.Feed("[1]", id => PollOrOption(id, parts, option), updates);
    }

    private static string PollOrOption(long id, string parts, Func<long, string> option)
    {
        if (id == 1)
        {
            return PollJson(parts);
        }

        return option(id);
    }

    private static async Task<Story> GetPollAsync(string parts, Func<long, string> option)
    {
        var snapshot = await AccessorHost.LoadAsync(PollFeed(parts, option));
        return Assert.Single(snapshot.Stories);
    }

    private static string Option12Or(long id, string body)
    {
        if (id == 12)
        {
            return body;
        }

        return DefaultOption(id);
    }

    private static string StoryOrJob(long id)
    {
        if (id == 1)
        {
            return """{"id":1,"type":"story","by":"ann","time":1700000000,"title":"A"}""";
        }

        return """{"id":2,"type":"job","by":"ann","time":1700000000,"title":"B"}""";
    }

    private static string DefaultOption(long id)
    {
        return OptionJson(id, (int)id);
    }

    /// <summary>
    /// A poll with three parts has the type Poll and its options in display order with their votes.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PollHasItsOptionsInDisplayOrder()
    {
        var story = await GetPollAsync("[13,11,12]", id => OptionJson(id, (int)id * 2, $"Option {id}"));

        Assert.Equal(StoryType.Poll, story.Type);
        var poll = Assert.IsType<Poll>(story.Poll);
        Assert.Equal([13L, 11L, 12L], poll.OptionIds);
        Assert.Equal(3, poll.OptionCount);
        Assert.Equal(["13", "11", "12"], poll.Options.Select(option => option.Id));
        Assert.Equal([26, 22, 24], poll.Options.Select(option => option.Votes));
        Assert.Equal(["Option 13", "Option 11", "Option 12"], poll.Options.Select(option => option.Text));
    }

    /// <summary>
    /// A deleted option, a dead option, an option of another poll, an option of another type and an option with empty text are left out.
    /// </summary>
    /// <param name="body">The JSON of option 12.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("""{"id":12,"type":"pollopt","time":1,"poll":1,"score":5,"text":"No","deleted":true}""")]
    [InlineData("""{"id":12,"type":"pollopt","time":1,"poll":1,"score":5,"text":"No","dead":true}""")]
    [InlineData("""{"id":12,"type":"pollopt","time":1,"poll":2,"score":5,"text":"No"}""")]
    [InlineData("""{"id":12,"type":"comment","time":1,"poll":1,"score":5,"text":"No"}""")]
    [InlineData("""{"id":12,"type":"pollopt","time":1,"poll":1,"score":5,"text":"<p></p>"}""")]
    [InlineData("""{"id":12,"type":"pollopt","time":1,"poll":1,"score":5}""")]
    [InlineData("null")]
    public async Task UnwantedOptionsAreLeftOut(string body)
    {
        var story = await GetPollAsync("[11,12,13]", id => Option12Or(id, body));

        Assert.Equal(["11", "13"], story.Poll!.Options.Select(option => option.Id));
        Assert.Equal(3, story.Poll.OptionCount);
    }

    /// <summary>
    /// HTML in the text of an option becomes plain text.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task HtmlInOptionTextBecomesPlainText()
    {
        var story = await GetPollAsync("[11]", id => OptionJson(id, text: "<b>Yes</b> &amp; <i>no</i>"));

        Assert.Equal("Yes & no", Assert.Single(story.Poll!.Options).Text);
    }

    /// <summary>
    /// The text of an option of 300 characters is kept and a longer text is cut to 300 characters.
    /// </summary>
    /// <param name="length">The length of the text.</param>
    /// <param name="expected">The expected length.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(300, 300)]
    [InlineData(301, 300)]
    public async Task OptionTextIsCutAtTheLimit(int length, int expected)
    {
        var story = await GetPollAsync("[11]", id => OptionJson(id, text: new string('a', length)));

        Assert.Equal(expected, Assert.Single(story.Poll!.Options).Text.Length);
    }

    /// <summary>
    /// A poll with no parts or with an empty list of parts has no options and the option count 0.
    /// </summary>
    /// <param name="json">The JSON of the poll.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("""{"id":1,"type":"poll","by":"ann","time":1700000000,"title":"Poll: Q?"}""")]
    [InlineData("""{"id":1,"type":"poll","by":"ann","time":1700000000,"title":"Poll: Q?","parts":[]}""")]
    [InlineData("""{"id":1,"type":"poll","by":"ann","time":1700000000,"title":"Poll: Q?","parts":null}""")]
    public async Task PollWithoutPartsHasNoOptions(string json)
    {
        var handler = FakeHttpMessageHandler.Feed("[1]", _ => json);

        var snapshot = await AccessorHost.LoadAsync(handler);

        var poll = Assert.Single(snapshot.Stories).Poll!;
        Assert.Empty(poll.OptionIds);
        Assert.Empty(poll.Options);
        Assert.Equal(0, poll.OptionCount);
        Assert.Equal([1L], handler.ItemRequests());
    }

    /// <summary>
    /// A poll with 31 parts loads 30 options and keeps the option count 31.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PollWithManyPartsLoadsTheFirstThirty()
    {
        var parts = "[" + string.Join(",", Enumerable.Range(101, 31)) + "]";
        var handler = PollFeed(parts, DefaultOption);

        var snapshot = await AccessorHost.LoadAsync(handler);

        var poll = Assert.Single(snapshot.Stories).Poll!;
        Assert.Equal(31, poll.OptionCount);
        Assert.Equal(30, poll.Options.Count);
        Assert.Equal(Enumerable.Range(101, 30).Select(id => (long)id), poll.OptionIds);
        Assert.Equal(31, handler.ItemRequests().Count);
        Assert.DoesNotContain(131L, handler.ItemRequests());
    }

    /// <summary>
    /// A failed option is left out, the poll stays, and a warning names the option.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailedOptionIsLeftOutAndLogged()
    {
        var logs = new ListLoggerProvider();
        var handler = FailingOptionHandler(id => id == 12);
        using var host = new AccessorHost(handler, logs: logs);

        var snapshot = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        var story = Assert.Single(snapshot.Stories);
        Assert.Equal(["11", "13"], story.Poll!.Options.Select(option => option.Id));
        Assert.Contains("Warning: Poll option 12 could not be loaded and is left out.", logs.Messages);
    }

    /// <summary>
    /// A feed where every option fails still loads, and the miss line counts the option requests.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedWhereEveryOptionFailsStillLoads()
    {
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(FailingOptionHandler(_ => true), logs: logs);

        var snapshot = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        var story = Assert.Single(snapshot.Stories);
        Assert.Empty(story.Poll!.Options);
        Assert.Equal(3, story.Poll.OptionCount);
        Assert.Single(logs.Messages, message => message.StartsWith("Information: Feed Top: cache miss. Loaded 1 stories with 4 item requests in ", StringComparison.Ordinal));
    }

    /// <summary>
    /// The options of a poll load with at most the configured number of requests at one time.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PollOptionsLoadWithinTheConcurrencyLimit()
    {
        var gate = new object();
        var inFlight = 0;
        var maxInFlight = 0;
        var handler = new FakeHttpMessageHandler(async (request, token) =>
        {
            if (FakeHttpMessageHandler.IsUpdates(request))
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates);
            }

            if (!FakeHttpMessageHandler.IsItem(request))
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, "[1]");
            }

            var id = FakeHttpMessageHandler.ItemId(request);
            if (id == 1)
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, PollJson("[" + string.Join(',', Enumerable.Range(101, 12)) + "]"));
            }

            lock (gate)
            {
                inFlight++;
                maxInFlight = Math.Max(maxInFlight, inFlight);
            }

            // Every request lasts long enough that requests overlap when the limit lets them.
            await Task.Delay(TimeSpan.FromMilliseconds(20), token);
            lock (gate)
            {
                inFlight--;
            }

            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, DefaultOption(id));
        });
        using var host = new AccessorHost(handler, new() { ["Stories:MaxConcurrency"] = "1" });

        var snapshot = await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        Assert.Equal(12, Assert.Single(snapshot.Stories).Poll!.Options.Count);
        Assert.Equal(1, maxInFlight);
    }

    /// <summary>
    /// An option that updates.json names is fetched again on the next load, and an option that it does not name comes from the cache.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OptionInUpdatesIsFetchedAgain()
    {
        var handler = PollFeed("[11,12]", DefaultOption, () => FakeHttpMessageHandler.Reply(HttpStatusCode.OK, """{"items":[12]}"""));
        using var host = new AccessorHost(handler);
        await host.Accessor.GetSnapshotAsync(FeedKind.Top);
        host.Cache.Remove(new RemoveCacheCriteria { Key = "feed:Top" });
        host.Cache.Remove(new RemoveCacheCriteria { Key = "updates" });

        await host.Accessor.GetSnapshotAsync(FeedKind.Top);

        var requests = handler.ItemRequests();
        Assert.Equal(2, requests.Count(id => id == 12));
        Assert.Equal(1, requests.Count(id => id == 11));
        Assert.Equal(1, requests.Count(id => id == 1));
    }

    /// <summary>
    /// A story and a job get the types Story and Job and no poll.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StoryAndJobHaveNoPoll()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2]", StoryOrJob);

        var snapshot = await AccessorHost.LoadAsync(handler);

        Assert.Equal([StoryType.Story, StoryType.Job], snapshot.Stories.Select(story => story.Type));
        Assert.All(snapshot.Stories, story => Assert.Null(story.Poll));
    }

    /// <summary>
    /// A poll and a story in one feed both stay, in feed order, and only the poll has options.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task PollAndStoryShareOneFeed()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2]", id => PollThenStory(id));

        var snapshot = await AccessorHost.LoadAsync(handler);

        Assert.Equal([StoryType.Poll, StoryType.Story], snapshot.Stories.Select(story => story.Type));
        Assert.Equal(["11"], snapshot.Stories[0].Poll!.Options.Select(option => option.Id));
        Assert.Null(snapshot.Stories[1].Poll);
    }

    private static string PollThenStory(long id)
    {
        if (id == 1)
        {
            return PollJson("[11]");
        }

        if (id == 2)
        {
            return FakeHttpMessageHandler.ItemJson(2);
        }

        return DefaultOption(id);
    }

    private static FakeHttpMessageHandler FailingOptionHandler(Func<long, bool> fails)
    {
        return new FakeHttpMessageHandler((request, _) =>
        {
            if (FakeHttpMessageHandler.IsUpdates(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates));
            }

            if (!FakeHttpMessageHandler.IsItem(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, "[1]"));
            }

            var id = FakeHttpMessageHandler.ItemId(request);
            if (id == 1)
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, PollJson("[11,12,13]")));
            }

            if (fails(id))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.NotFound));
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, DefaultOption(id)));
        });
    }
}

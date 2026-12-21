using Microsoft.Extensions.Time.Testing;
using NewsFeed.Common;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the profiles that updates.json names.
/// </summary>
public class StoriesAccessorProfileUpdatesTests
{
    private static GetAuthorProfileCriteria Profile(string id)
    {
        return new GetAuthorProfileCriteria { Id = id };
    }

    private static GetAuthorStoriesPageCriteria Stories(string id)
    {
        var query = new StoriesQuery
        {
            Feed = FeedKind.Top,
            Trending = false,
            Page = 1,
            PageSize = 10,
            Sort = StoriesSort.Rank,
            OnlyWithLink = false,
        };
        return new GetAuthorStoriesPageCriteria
        {
            Id = id,
            Query = query,
        };
    }

    /// <summary>
    /// A profile that updates.json names loses its two keys, and a profile that it does not name keeps them.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task NamedProfileLosesItsKeys()
    {
        var updates = FakeHttpMessageHandler.NoUpdates;
        var handler = AuthorFakeHn.Create(name => AuthorFakeHn.UserJson(name, [1, 2]), AuthorFakeHn.StoryJson, () => updates);
        using var host = new AccessorHost(handler);
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, 10_000, host.CacheLog);
        var accessor = host.CreateAccessor(time, cache);
        foreach (var id in new[] { "pg", "sam" })
        {
            await accessor.GetAuthorAsync(Profile(id));
            await accessor.GetAuthorStoriesAsync(Stories(id));
        }

        updates = """{"items":[],"profiles":["pg"]}""";
        time.Advance(TimeSpan.FromSeconds(11));
        await accessor.GetAuthorAsync(Profile("other"));

        Assert.Null(cache.GetResult<AuthorProfile?>("author:pg"));
        Assert.Null(cache.GetResult<StoriesSnapshot?>("author-stories:pg"));
        Assert.NotNull(cache.GetResult<AuthorProfile?>("author:sam"));
        Assert.NotNull(cache.GetResult<StoriesSnapshot?>("author-stories:sam"));
    }

    /// <summary>
    /// After a profile change, the next read of the profile asks Hacker News again.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ProfileChangeMakesTheNextReadLoadAgain()
    {
        var updates = FakeHttpMessageHandler.NoUpdates;
        var handler = AuthorFakeHn.Create(name => AuthorFakeHn.UserJson(name, [1, 2]), AuthorFakeHn.StoryJson, () => updates);
        using var host = new AccessorHost(handler);
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        await accessor.GetAuthorAsync(Profile("pg"));
        updates = """{"items":[],"profiles":["pg"]}""";
        time.Advance(TimeSpan.FromSeconds(11));

        await accessor.GetAuthorAsync(Profile("pg"));

        Assert.Equal(2, handler.UserRequests());
    }

    /// <summary>
    /// An answer with no profiles field, and an answer with a null profiles field, still parse and still give the item ids.
    /// </summary>
    /// <param name="body">The body of updates.json.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("""{"items":[1]}""")]
    [InlineData("""{"items":[1],"profiles":null}""")]
    public async Task AnswerWithoutProfilesStillParses(string body)
    {
        var handler = AuthorFakeHn.Create(name => AuthorFakeHn.UserJson(name, [1]), AuthorFakeHn.StoryJson, () => body);
        using var host = new AccessorHost(handler);
        var time = new FakeTimeProvider();
        var cache = new CacheUtility(time, 10_000, host.CacheLog);
        var accessor = host.CreateAccessor(time, cache);
        await accessor.GetAuthorStoriesAsync(Stories("pg"));

        Assert.NotNull(cache.GetResult<IReadOnlyList<long>>("updates"));
        Assert.Equal([1L], cache.GetResult<IReadOnlyList<long>>("updates")!.Value);
        Assert.NotNull(cache.GetResult<AuthorProfile?>("author:pg"));
    }
}

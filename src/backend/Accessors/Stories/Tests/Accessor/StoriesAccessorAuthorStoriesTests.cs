using System.Net;
using Microsoft.Extensions.Time.Testing;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the stories of an author that the stories accessor reads.
/// </summary>
public class StoriesAccessorAuthorStoriesTests
{
    private static GetAuthorStoriesPageCriteria Criteria(string id = "pg", string? search = null, int pageSize = 10, CancellationToken cancellation = default)
    {
        var query = new StoriesQuery
        {
            Feed = FeedKind.Top,
            Trending = false,
            Page = 1,
            PageSize = pageSize,
            Search = search,
            Sort = StoriesSort.Rank,
            OnlyWithLink = false,
        };
        return new GetAuthorStoriesPageCriteria
        {
            Id = id,
            Query = query,
            Cancellation = cancellation,
        };
    }

    private static string StoryOrComment(long id)
    {
        if (id % 10 < 3)
        {
            return AuthorFakeHn.StoryJson(id);
        }

        return AuthorFakeHn.CommentJson(id);
    }

    private static FakeHttpMessageHandler Handler(int count, Func<long, string> item, Func<bool>? down = null)
    {
        return AuthorFakeHn.Create(name => AuthorFakeHn.UserJson(name, FakeHnData.Range(1, count)), item, down: down);
    }

    /// <summary>
    /// The accessor reads only the first 100 items, keeps the stories in the order of the author list, ranks them from 1, and marks none as trending.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OnlyTheFirstHundredItemsCountAndTheStoriesAreFiltered()
    {
        var handler = Handler(150, StoryOrComment);
        using var host = new AccessorHost(handler);

        var page = (await host.Accessor.GetAuthorStoriesAsync(Criteria())).Page!;

        Assert.Equal(30, page.Total);
        Assert.Equal(3, page.PageCount);
        Assert.Equal([1L, 2, 10, 11, 12, 20, 21, 22, 30, 31], FakeHnData.Ids(page.Stories));
        Assert.Equal(Enumerable.Range(1, 10), page.Stories.Select(story => story.Rank));
        Assert.All(page.Stories, story => Assert.False(story.IsTrending));
        Assert.Equal(FakeHnData.Range(1, 100), handler.ItemRequests().Order().ToList());
    }

    /// <summary>
    /// No story is trending, also the stories with the most points, which a feed would mark.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task NoStoryIsTrending()
    {
        using var host = new AccessorHost(Handler(100, StoryOrComment));

        var page = (await host.Accessor.GetAuthorStoriesAsync(Criteria(pageSize: 50))).Page!;

        Assert.Equal(30, page.Stories.Count);
        Assert.All(page.Stories, story => Assert.False(story.IsTrending));
    }

    /// <summary>
    /// The trending filter, the link filter, the sort, and the feed of the query do not change the result.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedFiltersOfTheQueryAreIgnored()
    {
        using var host = new AccessorHost(Handler(100, StoryOrComment));
        var criteria = Criteria() with
        {
            Query = Criteria().Query with
            {
                Feed = FeedKind.Best,
                Trending = true,
                OnlyWithLink = true,
                Sort = StoriesSort.Points,
            },
        };

        var page = (await host.Accessor.GetAuthorStoriesAsync(criteria)).Page!;

        Assert.Equal(30, page.Total);
        Assert.Equal([1L, 2, 10, 11, 12, 20, 21, 22, 30, 31], FakeHnData.Ids(page.Stories));
    }

    /// <summary>
    /// The setting MaxAuthorItems gives the number of items that the accessor reads.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task MaxAuthorItemsSetsTheNumberOfItemRequests()
    {
        var handler = Handler(50, AuthorFakeHn.StoryJson);
        using var host = new AccessorHost(handler, new() { ["Stories:MaxAuthorItems"] = "5" });

        var page = (await host.Accessor.GetAuthorStoriesAsync(Criteria())).Page!;

        Assert.Equal(5, page.Total);
        Assert.Equal(5, handler.ItemRequests().Count);
    }

    /// <summary>
    /// The search of the query works on the titles of the stories of the author.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task SearchFindsTheStoriesByTitle()
    {
        using var host = new AccessorHost(Handler(100, StoryOrComment));

        var page = (await host.Accessor.GetAuthorStoriesAsync(Criteria(search: "Story 21"))).Page!;

        Assert.Equal([21L], FakeHnData.Ids(page.Stories));
        Assert.Equal(1, page.Total);
    }

    /// <summary>
    /// An author who wrote only comments gives an empty page and no exception.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OnlyCommentsGiveAnEmptyPage()
    {
        using var host = new AccessorHost(Handler(100, AuthorFakeHn.CommentJson));

        var page = (await host.Accessor.GetAuthorStoriesAsync(Criteria("sam"))).Page!;

        Assert.Empty(page.Stories);
        Assert.Equal(0, page.Total);
        Assert.Equal(0, page.PageCount);
    }

    /// <summary>
    /// An author with no item gives an empty page.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task AuthorWithoutItemsGivesAnEmptyPage()
    {
        var handler = AuthorFakeHn.Create(name => AuthorFakeHn.UserJson(name, []), AuthorFakeHn.StoryJson);
        using var host = new AccessorHost(handler);

        var page = (await host.Accessor.GetAuthorStoriesAsync(Criteria())).Page!;

        Assert.Empty(page.Stories);
        Assert.Empty(handler.ItemRequests());
    }

    /// <summary>
    /// A comment costs one request, because the item cache keeps the null for the comment.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ReloadOfTheListMakesNoItemRequest()
    {
        var handler = Handler(30, StoryOrComment);
        using var host = new AccessorHost(handler);
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        await accessor.GetAuthorStoriesAsync(Criteria());
        time.Advance(TimeSpan.FromMinutes(11));

        var page = (await accessor.GetAuthorStoriesAsync(Criteria())).Page!;

        Assert.Equal(30, handler.ItemRequests().Count);
        Assert.Equal(2, handler.UserRequests());
        Assert.Equal(9, page.Total);
    }

    /// <summary>
    /// An unknown author gives no page, makes no item request, and the null is kept.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnknownAuthorGivesNoPage()
    {
        var handler = AuthorFakeHn.Create(_ => "null", AuthorFakeHn.StoryJson);
        using var host = new AccessorHost(handler);

        var first = await host.Accessor.GetAuthorStoriesAsync(Criteria("nobody"));
        var second = await host.Accessor.GetAuthorStoriesAsync(Criteria("nobody"));

        Assert.Null(first.Page);
        Assert.Null(second.Page);
        Assert.Equal(1, handler.UserRequests());
        Assert.Empty(handler.ItemRequests());
    }

    /// <summary>
    /// When every item request fails and nothing is kept, the accessor throws NewsFeedException.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task EveryItemFailingThrows()
    {
        var handler = new FakeHttpMessageHandler((request, _) =>
        {
            if (AuthorFakeHn.IsUser(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, AuthorFakeHn.UserJson("pg", [1, 2, 3])));
            }

            if (FakeHttpMessageHandler.IsItem(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError));
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates));
        });
        using var host = new AccessorHost(handler);

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetAuthorStoriesAsync(Criteria()));

        Assert.Equal("The author is not available.", error.Message);
        Assert.IsType<NewsFeedException>(error.InnerException);
        Assert.Equal("No item of the author could be loaded.", error.InnerException.Message);
    }

    /// <summary>
    /// A profile that is only kept and is stale does not load the list, and the accessor throws NewsFeedException.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StaleProfileDoesNotLoadTheList()
    {
        var down = false;
        using var host = new AccessorHost(Handler(3, AuthorFakeHn.StoryJson, () => down));
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        await accessor.GetAuthorAsync(new GetAuthorProfileCriteria { Id = "pg" });
        down = true;
        time.Advance(TimeSpan.FromMinutes(11));

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => accessor.GetAuthorStoriesAsync(Criteria()));

        Assert.Equal("The profile of the author is not fresh, so the list is not loaded.", error.InnerException!.Message);
    }

    /// <summary>
    /// An item that fails is left out when another item loads.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task OneFailingItemIsLeftOut()
    {
        var handler = new FakeHttpMessageHandler((request, _) =>
        {
            if (AuthorFakeHn.IsUser(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, AuthorFakeHn.UserJson("pg", [1, 2, 3])));
            }

            if (FakeHttpMessageHandler.IsItem(request) && FakeHttpMessageHandler.ItemId(request) == 2)
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError));
            }

            if (FakeHttpMessageHandler.IsItem(request))
            {
                return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, AuthorFakeHn.StoryJson(FakeHttpMessageHandler.ItemId(request))));
            }

            return Task.FromResult(FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates));
        });
        using var host = new AccessorHost(handler);

        var page = (await host.Accessor.GetAuthorStoriesAsync(Criteria())).Page!;

        Assert.Equal([1L, 3], FakeHnData.Ids(page.Stories));
        Assert.Equal([1, 2], page.Stories.Select(story => story.Rank));
    }

    /// <summary>
    /// A failing reload gives the kept list marked as stale, also when the cache still holds the old profile and the old items.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailingReloadGivesTheKeptListAsStale()
    {
        var down = false;
        using var host = new AccessorHost(Handler(30, StoryOrComment, () => down));
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        var first = (await accessor.GetAuthorStoriesAsync(Criteria())).Page!;
        down = true;
        time.Advance(TimeSpan.FromMinutes(11));

        var second = (await accessor.GetAuthorStoriesAsync(Criteria())).Page!;

        Assert.False(first.IsStale);
        Assert.True(second.IsStale);
        Assert.Equal(first.UpdatedAt, second.UpdatedAt);
        Assert.Equal(FakeHnData.Ids(first.Stories), FakeHnData.Ids(second.Stories));
    }

    /// <summary>
    /// When Hacker News is down and nothing is kept, the accessor throws NewsFeedException and writes a warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailureWithNoKeptListThrows()
    {
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(Handler(30, StoryOrComment, () => true), logs: logs);

        await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetAuthorStoriesAsync(Criteria()));

        Assert.Contains("Warning: Author pg: the stories could not be loaded and there is no list to serve.", logs.Messages);
    }

    /// <summary>
    /// A cancel by the caller is not turned into NewsFeedException.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CancelIsNotWrapped()
    {
        using var host = new AccessorHost(AuthorFakeHn.Hanging());
        using var source = new CancellationTokenSource(TimeSpan.FromMilliseconds(50));

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => host.Accessor.GetAuthorStoriesAsync(Criteria(cancellation: source.Token)));
    }

    /// <summary>
    /// A miss of the list writes one line with the author, the stories, the item requests, and the duration.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ListMissIsLogged()
    {
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(Handler(100, StoryOrComment), logs: logs);

        await host.Accessor.GetAuthorStoriesAsync(Criteria());

        Assert.Contains(logs.Messages, message => message.StartsWith("Information: Author pg: stories cache miss. Loaded 30 stories with 100 item requests in ", StringComparison.Ordinal));
    }

    /// <summary>
    /// A feed load still throws when no story of the feed loads.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FeedLoadStillThrowsWhenNoStoryLoads()
    {
        var handler = FakeHttpMessageHandler.Feed("[1,2]", AuthorFakeHn.CommentJson);
        using var host = new AccessorHost(handler);

        await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetSnapshotAsync(FeedKind.Top));
    }
}

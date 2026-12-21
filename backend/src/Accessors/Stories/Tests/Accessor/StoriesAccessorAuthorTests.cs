using Microsoft.Extensions.Time.Testing;
using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the profile of an author that the stories accessor reads.
/// </summary>
public class StoriesAccessorAuthorTests
{
    private static GetAuthorProfileCriteria Criteria(string id = "pg", CancellationToken cancellation = default)
    {
        return new GetAuthorProfileCriteria
        {
            Id = id,
            Cancellation = cancellation,
        };
    }

    private static FakeHttpMessageHandler Handler(Func<bool>? down = null)
    {
        return AuthorFakeHn.Create(name => AuthorFakeHn.UserJson(name, [5, 4, 3]), AuthorFakeHn.StoryJson, down: down);
    }

    /// <summary>
    /// The accessor reads a profile once in ten minutes and gives the fields of the user.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ProfileLoadsOnceInTenMinutes()
    {
        var handler = Handler();
        using var host = new AccessorHost(handler);
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);

        var first = (await accessor.GetAuthorAsync(Criteria())).Profile;
        time.Advance(TimeSpan.FromMinutes(9) + TimeSpan.FromSeconds(59));
        var second = (await accessor.GetAuthorAsync(Criteria())).Profile;

        Assert.Equal(1, handler.UserRequests());
        Assert.Same(first, second);
        Assert.Equal("pg", first!.Id);
        Assert.Equal(42, first.Karma);
        Assert.Equal(3, first.SubmittedCount);
        Assert.False(first.IsStale);

        time.Advance(TimeSpan.FromSeconds(1));
        await accessor.GetAuthorAsync(Criteria());

        Assert.Equal(2, handler.UserRequests());
    }

    /// <summary>
    /// An unknown user gives no profile, and the accessor keeps the null for ten minutes.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnknownUserGivesNoProfileAndTheNullIsCached()
    {
        var handler = AuthorFakeHn.Create(_ => "null", AuthorFakeHn.StoryJson);
        using var host = new AccessorHost(handler);

        var first = await host.Accessor.GetAuthorAsync(Criteria("nobody"));
        var second = await host.Accessor.GetAuthorAsync(Criteria("nobody"));

        Assert.Null(first.Profile);
        Assert.Null(second.Profile);
        Assert.Equal(1, handler.UserRequests());
    }

    /// <summary>
    /// A user without an id gives no profile.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UserWithoutIdGivesNoProfile()
    {
        var handler = AuthorFakeHn.Create(_ => """{"created":1,"karma":1}""", AuthorFakeHn.StoryJson);
        using var host = new AccessorHost(handler);

        Assert.Null((await host.Accessor.GetAuthorAsync(Criteria())).Profile);
    }

    /// <summary>
    /// The accessor keeps the case of the user name in the request, because Hacker News counts the case.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UserNameKeepsItsCase()
    {
        var users = new Dictionary<string, string> { ["pg"] = AuthorFakeHn.UserJson("pg", [1]) };
        var handler = AuthorFakeHn.Create(name => users.GetValueOrDefault(name, "null"), AuthorFakeHn.StoryJson);
        using var host = new AccessorHost(handler);

        var lower = await host.Accessor.GetAuthorAsync(Criteria("pg"));
        var upper = await host.Accessor.GetAuthorAsync(Criteria("PG"));

        Assert.NotNull(lower.Profile);
        Assert.Null(upper.Profile);
        Assert.Equal(2, handler.UserRequests());
    }

    /// <summary>
    /// A failing reload after the fresh time gives the kept profile marked as stale.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailingReloadGivesTheKeptProfileAsStale()
    {
        var down = false;
        using var host = new AccessorHost(Handler(() => down));
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        var first = (await accessor.GetAuthorAsync(Criteria())).Profile;
        down = true;
        time.Advance(TimeSpan.FromMinutes(11));

        var second = (await accessor.GetAuthorAsync(Criteria())).Profile;

        Assert.False(first!.IsStale);
        Assert.True(second!.IsStale);
        Assert.Equal(first.FetchedAt, second.FetchedAt);
        Assert.Equal(first.Id, second.Id);
    }

    /// <summary>
    /// A kept unknown user stays unknown when Hacker News fails.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailingReloadKeepsAnUnknownUserUnknown()
    {
        var down = false;
        var handler = AuthorFakeHn.Create(_ => "null", AuthorFakeHn.StoryJson, down: () => down);
        using var host = new AccessorHost(handler);
        var time = new FakeTimeProvider();
        var accessor = host.CreateAccessor(time);
        await accessor.GetAuthorAsync(Criteria("nobody"));
        down = true;
        time.Advance(TimeSpan.FromMinutes(11));

        Assert.Null((await accessor.GetAuthorAsync(Criteria("nobody"))).Profile);
    }

    /// <summary>
    /// With no kept profile, a failing Hacker News gives NewsFeedException and a warning.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FailureWithNoKeptProfileThrows()
    {
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(Handler(() => true), logs: logs);

        var error = await Assert.ThrowsAsync<NewsFeedException>(() => host.Accessor.GetAuthorAsync(Criteria()));

        Assert.Equal("The author is not available.", error.Message);
        Assert.Contains("Warning: Author pg: Hacker News did not answer and there is no profile to serve.", logs.Messages);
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

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => host.Accessor.GetAuthorAsync(Criteria(cancellation: source.Token)));
    }

    /// <summary>
    /// A profile miss writes one line with the author and the duration, and no address.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ProfileMissIsLogged()
    {
        var logs = new ListLoggerProvider();
        using var host = new AccessorHost(Handler(), logs: logs);

        await host.Accessor.GetAuthorAsync(Criteria());

        Assert.Contains(logs.Messages, message => message.StartsWith("Information: Author pg: profile cache miss. Loaded the profile in ", StringComparison.Ordinal));
    }
}

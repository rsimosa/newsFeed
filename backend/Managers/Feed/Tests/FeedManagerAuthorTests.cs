using NewsFeed.Accessors;
using NewsFeed.Common;
using NSubstitute;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Managers.Tests;

/// <summary>
/// Tests for the author queries of the feed manager.
/// </summary>
public class FeedManagerAuthorTests : FeedManagerTestBase
{
    private static readonly AuthorProfile Profile = new()
    {
        Id = "Pg",
        Created = Start,
        Karma = 1,
        SubmittedCount = 2,
        RecentIds = [1],
        FetchedAt = Start,
    };

    private static readonly StoriesPage Page = new()
    {
        Stories = [],
        Total = 0,
        PageCount = 0,
        Page = 1,
        PageSize = 20,
        UpdatedAt = Start,
    };

    /// <summary>
    /// The manager gives the id with its case and the token to the accessor, and returns the profile of the accessor.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ProfileGoesThroughWithTheCaseAndTheToken()
    {
        using var source = new CancellationTokenSource();
        Accessor.GetAuthorAsync(Arg.Is<GetAuthorProfileCriteria>(criteria => criteria.Id == "Pg" && criteria.Cancellation == source.Token))
            .Returns(new GetAuthorProfileResult { Profile = Profile });
        var manager = CreateManager();

        var result = await manager.GetAuthorAsync(new GetAuthorCriteria
        {
            Id = "Pg",
            Cancellation = source.Token,
        });

        Assert.Same(Profile, result.Profile);
    }

    /// <summary>
    /// An unknown author gives no profile, and no error.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnknownAuthorGivesNoProfile()
    {
        Accessor.GetAuthorAsync(Arg.Any<GetAuthorProfileCriteria>()).Returns(new GetAuthorProfileResult { Profile = null });
        var manager = CreateManager();

        var result = await manager.GetAuthorAsync(new GetAuthorCriteria { Id = "nobody" });

        Assert.Null(result.Profile);
    }

    /// <summary>
    /// An id of 1 and an id of 15 characters reach the accessor, and every allowed character is allowed.
    /// </summary>
    /// <param name="id">The author id.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("a")]
    [InlineData("abcdefghijklmno")]
    [InlineData("A_b-9")]
    public async Task IdsOfAllowedFormReachTheAccessor(string id)
    {
        Accessor.GetAuthorAsync(Arg.Any<GetAuthorProfileCriteria>()).Returns(new GetAuthorProfileResult { Profile = null });
        Accessor.GetAuthorStoriesAsync(Arg.Any<GetAuthorStoriesPageCriteria>()).Returns(new GetAuthorStoriesPageResult { Page = null });
        var manager = CreateManager();

        await manager.GetAuthorAsync(new GetAuthorCriteria { Id = id });
        await manager.GetAuthorStoriesAsync(new GetAuthorStoriesCriteria { Id = id, Query = Query() });

        await Accessor.Received(1).GetAuthorAsync(Arg.Is<GetAuthorProfileCriteria>(criteria => criteria.Id == id));
        await Accessor.Received(1).GetAuthorStoriesAsync(Arg.Is<GetAuthorStoriesPageCriteria>(criteria => criteria.Id == id));
    }

    /// <summary>
    /// An id that is empty, has 16 characters, has a character that is not allowed, or ends with a line break throws before the accessor is called, and the error names the field id.
    /// </summary>
    /// <param name="id">The author id.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("")]
    [InlineData("sixteen_chars_xx")]
    [InlineData("a.b")]
    [InlineData("<script>")]
    [InlineData("pg\n")]
    [InlineData("a b")]
    public async Task IdThatIsNotAllowedThrowsBeforeTheAccessor(string id)
    {
        var manager = CreateManager();

        var profileError = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetAuthorAsync(new GetAuthorCriteria { Id = id }));
        var storiesError = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetAuthorStoriesAsync(new GetAuthorStoriesCriteria { Id = id, Query = Query() }));

        Assert.Equal(["The author id must have 1 to 15 letters, digits, underscores or dashes."], profileError.Errors["id"]);
        Assert.Equal(["id"], storiesError.Errors.Keys);
        await Accessor.DidNotReceive().GetAuthorAsync(Arg.Any<GetAuthorProfileCriteria>());
        await Accessor.DidNotReceive().GetAuthorStoriesAsync(Arg.Any<GetAuthorStoriesPageCriteria>());
    }

    /// <summary>
    /// The stories query goes to the accessor with the id, the query, and the token, and the manager returns the page of the accessor.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task StoriesGoThroughWithTheQueryAndTheToken()
    {
        using var source = new CancellationTokenSource();
        var query = Query(search: "rust", page: 2, pageSize: 5);
        Accessor.GetAuthorStoriesAsync(Arg.Is<GetAuthorStoriesPageCriteria>(criteria => criteria.Id == "Pg" && criteria.Query == query && criteria.Cancellation == source.Token))
            .Returns(new GetAuthorStoriesPageResult { Page = Page });
        var manager = CreateManager();

        var result = await manager.GetAuthorStoriesAsync(new GetAuthorStoriesCriteria
        {
            Id = "Pg",
            Query = query,
            Cancellation = source.Token,
        });

        Assert.Same(Page, result.Page);
    }

    /// <summary>
    /// The query rules of the stories list apply to the author list.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task QueryRulesAreTheRulesOfTheStoriesList()
    {
        var manager = CreateManager();
        var query = Query(page: 0, pageSize: 51, search: new string('a', StoriesLimits.MaxSearchLength + 1));

        var error = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetAuthorStoriesAsync(new GetAuthorStoriesCriteria { Id = "pg", Query = query }));

        Assert.Equal(["page", "pageSize", "search"], error.Errors.Keys.Order().ToArray());
        await Accessor.DidNotReceive().GetAuthorStoriesAsync(Arg.Any<GetAuthorStoriesPageCriteria>());
    }

    /// <summary>
    /// An unknown author gives no page, and no error.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task UnknownAuthorGivesNoPage()
    {
        Accessor.GetAuthorStoriesAsync(Arg.Any<GetAuthorStoriesPageCriteria>()).Returns(new GetAuthorStoriesPageResult { Page = null });
        var manager = CreateManager();

        var result = await manager.GetAuthorStoriesAsync(new GetAuthorStoriesCriteria { Id = "nobody", Query = Query() });

        Assert.Null(result.Page);
    }
}

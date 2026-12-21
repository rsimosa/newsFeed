using System.Globalization;
using Bogus;
using NewsFeed.Common;

namespace NewsFeed.Testing;

/// <summary>
/// Builders for the stories and the queries of the tests. A story gets random but repeatable values for every field that the test does not set.
/// </summary>
public static class StoriesTestData
{
    /// <summary>
    /// The value of the <c>url</c> parameter of <see cref="Story"/> that asks for a random link.
    /// </summary>
    public const string RandomUrl = "random";

    /// <summary>
    /// The page size that the query builder uses when a test gives none.
    /// </summary>
    public const int TestPageSize = 20;

    /// <summary>
    /// The time when every test snapshot was fetched.
    /// </summary>
    public static readonly DateTimeOffset Start = new(2026, 12, 1, 0, 0, 0, TimeSpan.Zero);

    /// <summary>
    /// Builds a story. The identifier is the number, and the rank is the number unless the test gives one. The author and the link are random for the number, so a run gives the same story every time.
    /// </summary>
    /// <param name="id">The story number.</param>
    /// <param name="title">The title.</param>
    /// <param name="minutes">The minutes after <see cref="Start"/> when the story was posted.</param>
    /// <param name="url">The link, null for a story with no link, or <see cref="RandomUrl"/>.</param>
    /// <param name="points">The points.</param>
    /// <param name="comments">The number of comments.</param>
    /// <param name="rank">The rank, or null for the number.</param>
    /// <returns>The story.</returns>
    public static Story Story(
        long id,
        string title,
        int minutes = 0,
        string? url = RandomUrl,
        int points = 0,
        int comments = 0,
        int? rank = null)
    {
        var faker = new Faker { Random = new Randomizer((int)id) };
        var link = url;
        if (url == RandomUrl)
        {
            link = faker.Internet.Url();
        }

        return new Story
        {
            Id = id.ToString(CultureInfo.InvariantCulture),
            Rank = rank ?? (int)id,
            Title = title,
            Url = link,
            Author = faker.Internet.UserName(),
            Time = Start.AddMinutes(minutes),
            Points = points,
            CommentCount = comments,
            DiscussionUrl = "https://news.ycombinator.com/item?id=" + id,
        };
    }

    /// <summary>
    /// Builds a query.
    /// </summary>
    /// <param name="search">The search text.</param>
    /// <param name="page">The page number.</param>
    /// <param name="pageSize">The page size.</param>
    /// <param name="sort">The sort.</param>
    /// <param name="onlyWithLink">True to keep only the stories with a link.</param>
    /// <param name="trending">True to keep only the trending stories.</param>
    /// <param name="feed">The feed.</param>
    /// <param name="type">The type to keep, or null for every type.</param>
    /// <returns>The query.</returns>
    public static StoriesQuery Query(
        string? search = null,
        int page = 1,
        int pageSize = TestPageSize,
        StoriesSort sort = StoriesSort.Newest,
        bool onlyWithLink = false,
        bool trending = false,
        FeedKind feed = FeedKind.Top,
        StoryType? type = null)
    {
        return new StoriesQuery
        {
            Feed = feed,
            Trending = trending,
            Page = page,
            PageSize = pageSize,
            Search = search,
            Sort = sort,
            OnlyWithLink = onlyWithLink,
            Type = type,
        };
    }

    /// <summary>
    /// Gets the titles of the stories of a page.
    /// </summary>
    /// <param name="page">The page.</param>
    /// <returns>The titles.</returns>
    public static string[] Titles(StoriesPage page)
    {
        return page.Stories.Select(story => story.Title).ToArray();
    }

    /// <summary>
    /// Gets the identifiers of the stories of a page.
    /// </summary>
    /// <param name="page">The page.</param>
    /// <returns>The identifiers.</returns>
    public static string[] Ids(StoriesPage page)
    {
        return page.Stories.Select(story => story.Id).ToArray();
    }
}

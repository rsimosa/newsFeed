using NewsFeed.Common;

namespace NewsFeed.Testing;

/// <summary>
/// Builders for the queries of the tests.
/// </summary>
public static class StoriesTestData
{
    /// <summary>
    /// The page size that the query builder uses when a test gives none.
    /// </summary>
    public const int TestPageSize = 20;

    /// <summary>
    /// The time when every test snapshot was fetched.
    /// </summary>
    public static readonly DateTimeOffset Start = new(2026, 12, 1, 0, 0, 0, TimeSpan.Zero);

    /// <summary>
    /// Builds a story. The identifier and the rank are the number.
    /// </summary>
    /// <param name="id">The story number.</param>
    /// <param name="title">The title.</param>
    /// <param name="minutes">The minutes after <see cref="Start"/> when the story was posted.</param>
    /// <param name="points">The points.</param>
    /// <param name="url">The link, or null for a story with no link.</param>
    /// <param name="comments">The number of comments.</param>
    /// <returns>The story.</returns>
    public static Story Story(long id, string title, int minutes = 0, int points = 0, string? url = null, int comments = 0)
    {
        return new Story
        {
            Id = id.ToString(System.Globalization.CultureInfo.InvariantCulture),
            Rank = (int)id,
            Title = title,
            Url = url,
            Author = "ann",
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
    /// <returns>The query.</returns>
    public static StoriesQuery Query(
        string? search = null,
        int page = 1,
        int pageSize = TestPageSize,
        StoriesSort sort = StoriesSort.Newest,
        bool onlyWithLink = false,
        bool trending = false,
        FeedKind feed = FeedKind.Top)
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

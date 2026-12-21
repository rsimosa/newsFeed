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
}

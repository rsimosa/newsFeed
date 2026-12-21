using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// Filters, sorts, and pages the stories of one snapshot. The accessor owns these rules so only one page leaves it.
/// </summary>
internal static partial class StoriesQueryRules
{
    private const int MinimumPoints = 10;
    private const double TopShare = 0.1;
    private const double MinimumHours = 1;

    /// <summary>
    /// Takes the page of the query from a snapshot. The filters run in this order: trending, link. The sort and the paging come after them. The page skips the stories of the earlier pages.
    /// Each story of the page has the trending flag of the whole snapshot.
    /// </summary>
    /// <param name="snapshot">The snapshot.</param>
    /// <param name="query">The query.</param>
    /// <returns>The page.</returns>
    public static StoriesPage GetPage(StoriesSnapshot snapshot, StoriesQuery query)
    {
        var trendingIds = FindTrendingIds(snapshot);
        IEnumerable<Story> stories = snapshot.Stories;
        if (query.Trending)
        {
            stories = stories.Where(story => trendingIds.Contains(story.Id));
        }

        if (query.OnlyWithLink)
        {
            stories = stories.Where(story => story.Url != null);
        }

        var result = Order(stories, query.Sort).ToList();
        var total = result.Count;
        var pageCount = (total + query.PageSize - 1) / query.PageSize;
        var page = result
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(story => story with { IsTrending = trendingIds.Contains(story.Id) })
            .ToList();
        return new StoriesPage
        {
            Stories = page,
            Total = total,
            PageCount = pageCount,
            Page = query.Page,
            PageSize = query.PageSize,
            UpdatedAt = snapshot.FetchedAt,
            IsStale = snapshot.IsStale,
        };
    }
}

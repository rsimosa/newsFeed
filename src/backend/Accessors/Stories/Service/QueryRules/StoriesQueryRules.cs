using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// Pages the stories of one snapshot. The accessor owns these rules so only one page leaves it.
/// </summary>
internal static class StoriesQueryRules
{
    /// <summary>
    /// Takes the page of the query from a snapshot. The page skips the stories of the earlier pages.
    /// </summary>
    /// <param name="snapshot">The snapshot.</param>
    /// <param name="query">The query.</param>
    /// <returns>The page.</returns>
    public static StoriesPage GetPage(StoriesSnapshot snapshot, StoriesQuery query)
    {
        var total = snapshot.Stories.Count;
        var pageCount = (total + query.PageSize - 1) / query.PageSize;
        var page = snapshot.Stories
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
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

using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// Filters, searches, sorts, and pages the stories of one snapshot. The accessor owns these rules so only one page leaves it.
/// <para>
/// The filters run in this order: type, trending, link, search. The sort and the paging come after them.
/// </para>
/// <para>
/// The search text is trimmed. An empty search keeps all stories. The exact group holds the stories whose title
/// or link contains the whole text, ignoring case. The result is the exact group followed by the fuzzy group, and each group
/// follows the chosen sort order.
/// </para>
/// <para>
/// The fuzzy group is skipped when the exact group has at least a page of stories or when the text has more than 30
/// characters. Otherwise the text is split into lower-case tokens on white space. A story is in the fuzzy group when
/// every token matches the title. A token matches when a title word (split on characters that are not letters or
/// digits) contains it, or has a Levenshtein distance to it of at most 2 for a token of 8 or more characters, 1 for
/// 4 to 7 characters, and 0 for fewer. A title word that is longer than the token plus the distance is cut to that
/// length before the comparison, so "kubernets" matches "kubernetes".
/// </para>
/// </summary>
internal static partial class StoriesQueryRules
{
    private const int MaxFuzzySearchLength = 30;
    private const int LongTokenLength = 8;
    private const int MediumTokenLength = 4;
    private const int MinimumPoints = 10;
    private const double TopShare = 0.1;
    private const double MinimumHours = 1;

    /// <summary>
    /// Takes the page of the query from a snapshot. The filters run in this order: type, trending, link, search. The sort and the paging come after them. The page skips the stories of the earlier pages.
    /// Each story of the page has the trending flag of the whole snapshot.
    /// </summary>
    /// <param name="snapshot">The snapshot.</param>
    /// <param name="query">The query.</param>
    /// <returns>The page.</returns>
    public static StoriesPage GetPage(StoriesSnapshot snapshot, StoriesQuery query)
    {
        var trendingIds = FindTrendingIds(snapshot);
        IEnumerable<Story> stories = snapshot.Stories;
        if (query.Type is not null)
        {
            stories = stories.Where(story => story.Type == query.Type);
        }

        if (query.Trending)
        {
            stories = stories.Where(story => trendingIds.Contains(story.Id));
        }

        if (query.OnlyWithLink)
        {
            stories = stories.Where(story => story.Url != null);
        }

        var search = query.Search?.Trim();
        List<Story> result;
        if (string.IsNullOrEmpty(search))
        {
            result = Order(stories, query.Sort).ToList();
        }
        else
        {
            result = Search(stories.ToList(), search, query);
        }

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

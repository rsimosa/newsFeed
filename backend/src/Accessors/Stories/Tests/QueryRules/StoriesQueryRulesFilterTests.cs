using NewsFeed.Common;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the order of the filters, the search, the sort, and the paging of the query rules.
/// </summary>
public class StoriesQueryRulesFilterTests : StoriesQueryRulesTestBase
{
    /// <summary>
    /// A story that the filters keep still shows the trending flag of the whole snapshot.
    /// </summary>
    [Fact]
    public void TrendingFlagComesFromTheWholeSnapshot()
    {
        var stories = TrendingTestStories();
        var linked = stories.ToArray();
        for (var index = 0; index < linked.Length; index++)
        {
            if (index != 9)
            {
                linked[index] = linked[index] with { Url = null };
            }
        }

        var page = Ask(Query(onlyWithLink: true), linked);

        Assert.True(Assert.Single(page.Stories).IsTrending);
    }

    /// <summary>
    /// The filters run before the search, so a fuzzy match appears when the link filter removes the exact matches.
    /// </summary>
    [Fact]
    public void FiltersRunBeforeTheSearch()
    {
        var stories = new[]
        {
            Story(1, "Rust one", url: null),
            Story(2, "Rust two", url: null),
            Story(3, "Rost three"),
        };

        var withoutFilter = Ask(Query("rust", pageSize: 2), stories);
        var withFilter = Ask(Query("rust", pageSize: 2, onlyWithLink: true), stories);

        Assert.Equal(2, withoutFilter.Total);
        Assert.Equal(["3"], Ids(withFilter));
    }

    /// <summary>
    /// The filters work together and then the search, the sort, and the paging run in order.
    /// </summary>
    [Fact]
    public void FiltersSearchSortAndPagingRunInOrder()
    {
        var stories = new[]
        {
            Story(1, "Rust a", minutes: 1, points: 1),
            Story(2, "Rust b", minutes: 2, points: 2, url: null),
            Story(3, "Rust c", minutes: 3, points: 3),
            Story(4, "Rust d", minutes: 4, points: 4, url: null),
            Story(5, "Go e", minutes: 5, points: 5),
            Story(6, "Rust f", minutes: 6, points: 6),
        };

        var page = Ask(Query("rust", page: 2, pageSize: 2, sort: StoriesSort.Points, onlyWithLink: true), stories);

        Assert.Equal(["1"], Ids(page));
        Assert.Equal(3, page.Total);
        Assert.Equal(2, page.PageCount);
    }

    /// <summary>
    /// The page has the fetch time of the snapshot.
    /// </summary>
    [Fact]
    public void UpdatedAtIsTheFetchTimeOfTheSnapshot()
    {
        var page = Ask(Query());

        Assert.Equal(Start, page.UpdatedAt);
    }

    private static Story[] TrendingTestStories()
    {
        return Enumerable.Range(1, 10).Select(id => Story(id, "Story " + id, minutes: -120, points: 20 + id)).ToArray();
    }
}

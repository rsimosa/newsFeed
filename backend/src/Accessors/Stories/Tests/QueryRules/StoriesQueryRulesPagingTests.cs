using NewsFeed.Common;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the paging of the query rules.
/// </summary>
public class StoriesQueryRulesPagingTests : StoriesQueryRulesTestBase
{
    private static readonly Story[] Sixty = Enumerable.Range(1, 60).Select(id => Story(id, $"Story {id}", id)).ToArray();

    /// <summary>
    /// The first page holds 20 of 60 stories on 3 pages.
    /// </summary>
    [Fact]
    public void FirstPageHoldsTwentyOfSixty()
    {
        var page = Ask(Query(), Sixty);

        Assert.Equal(20, page.Stories.Count);
        Assert.Equal(60, page.Total);
        Assert.Equal(3, page.PageCount);
        Assert.Equal(1, page.Page);
        Assert.Equal(20, page.PageSize);
    }

    /// <summary>
    /// The last page is full.
    /// </summary>
    [Fact]
    public void ThirdPageHoldsTwenty()
    {
        var page = Ask(Query(page: 3), Sixty);

        Assert.Equal(20, page.Stories.Count);
    }

    /// <summary>
    /// A page after the last page is empty and keeps the totals.
    /// </summary>
    [Fact]
    public void PageAfterLastIsEmptyWithTotals()
    {
        var page = Ask(Query(page: 4), Sixty);

        Assert.Empty(page.Stories);
        Assert.Equal(60, page.Total);
        Assert.Equal(3, page.PageCount);
    }

    /// <summary>
    /// A page size of 50 leaves 10 stories on page 2.
    /// </summary>
    [Fact]
    public void SecondPageOfFiftyHoldsTen()
    {
        var page = Ask(Query(page: 2, pageSize: 50), Sixty);

        Assert.Equal(10, page.Stories.Count);
        Assert.Equal(2, page.PageCount);
    }
}

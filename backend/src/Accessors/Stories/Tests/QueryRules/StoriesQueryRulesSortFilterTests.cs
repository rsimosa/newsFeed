using NewsFeed.Common;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the sort orders and the link filter of the query rules.
/// </summary>
public class StoriesQueryRulesSortFilterTests : StoriesQueryRulesTestBase
{
    private static readonly Story[] Stories =
    [
        Story(1, "B", minutes: 1, points: 5, comments: 9),
        Story(3, "D", minutes: 2, points: 9, comments: 1),
        Story(2, "C", minutes: 2, points: 9, comments: 1),
        Story(4, "A", minutes: 3, points: 1, comments: 5),
    ];

    /// <summary>
    /// Each sort orders by its key, and a tie keeps the feed order.
    /// </summary>
    /// <param name="sort">The sort.</param>
    /// <param name="expected">The expected identifiers.</param>
    [Theory]
    [InlineData(StoriesSort.Rank, new[] { "1", "2", "3", "4" })]
    [InlineData(StoriesSort.Newest, new[] { "4", "2", "3", "1" })]
    [InlineData(StoriesSort.Oldest, new[] { "1", "2", "3", "4" })]
    [InlineData(StoriesSort.Points, new[] { "2", "3", "1", "4" })]
    [InlineData(StoriesSort.Comments, new[] { "1", "4", "2", "3" })]
    public void SortOrdersByKeyThenRank(StoriesSort sort, string[] expected)
    {
        var page = Ask(Query(sort: sort), Stories);

        Assert.Equal(expected, Ids(page));
    }

    /// <summary>
    /// The link filter keeps the stories that have a URL.
    /// </summary>
    [Fact]
    public void OnlyWithLinkKeepsStoriesWithUrl()
    {
        var page = Ask(
            Query(onlyWithLink: true),
            Story(1, "With", url: "https://example.com"),
            Story(2, "Without", url: null));

        Assert.Equal(["With"], Titles(page));
    }
}

using NewsFeed.Common;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the page size and the typo edges of the query rules.
/// </summary>
public class StoriesQueryRulesEdgeTests : StoriesQueryRulesTestBase
{
    /// <summary>
    /// A page size of 1 is valid.
    /// </summary>
    [Fact]
    public void PageSizeOfOneIsValid()
    {
        var page = Ask(Query(pageSize: 1), Story(1, "One"), Story(2, "Two", minutes: 1));

        Assert.Equal(["Two"], Titles(page));
        Assert.Equal(2, page.PageCount);
    }

    /// <summary>
    /// A search of 30 characters or fewer gets the fuzzy group. A longer search does not.
    /// </summary>
    /// <param name="search">The search text.</param>
    /// <param name="length">The expected length of the search text.</param>
    /// <param name="title">The title of the one story.</param>
    /// <param name="expectedTotal">The expected number of matches.</param>
    [Theory]
    [InlineData("kubernets kubernets kubernetss", 30, "kubernetes kubernetes kubernetes", 1)]
    [InlineData("kubernets kubernets kubernets kubernets", 39, "Kubernetes tips", 0)]
    public void FuzzyGroupStopsAfterThirtyCharacters(string search, int length, string title, int expectedTotal)
    {
        var page = Ask(Query(search), Story(1, title));

        Assert.Equal(length, search.Length);
        Assert.Equal(expectedTotal, page.Total);
        Assert.Equal(expectedTotal, page.Stories.Count);
    }

    /// <summary>
    /// The typos that a token allows depend on its length, and a title word is cut before the comparison.
    /// </summary>
    /// <param name="search">The search text.</param>
    /// <param name="title">The title of the one story.</param>
    /// <param name="expectedTotal">The expected number of matches.</param>
    [Theory]
    [InlineData("go", "Gp news", 0)]
    [InlineData("kubernts", "kubernetes", 1)]
    [InlineData("kubernts", "kubernetesxyz", 1)]
    [InlineData("abcd", "xxabcz", 0)]
    public void TypoToleranceByTokenLength(string search, string title, int expectedTotal)
    {
        var page = Ask(Query(search), Story(1, title));

        Assert.Equal(expectedTotal, page.Total);
        Assert.Equal(expectedTotal, page.Stories.Count);
    }
}

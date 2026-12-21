using NewsFeed.Common;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the search of the query rules.
/// </summary>
public class StoriesQueryRulesSearchTests : StoriesQueryRulesTestBase
{
    /// <summary>
    /// An empty snapshot gives an empty page.
    /// </summary>
    [Fact]
    public void EmptySnapshotGivesEmptyPage()
    {
        var page = Ask(Query());

        Assert.Empty(page.Stories);
        Assert.Equal(0, page.Total);
        Assert.Equal(0, page.PageCount);
    }

    /// <summary>
    /// An empty or blank search keeps all stories.
    /// </summary>
    /// <param name="search">The search text.</param>
    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void EmptyOrBlankSearchKeepsAllStories(string search)
    {
        var page = Ask(Query(search), Story(1, "One"), Story(2, "Two"));

        Assert.Equal(2, page.Total);
    }

    /// <summary>
    /// A search without a match gives an empty result.
    /// </summary>
    [Fact]
    public void NoMatchGivesEmptyResult()
    {
        var page = Ask(Query("xyz"), Story(1, "Rust 2.0 released"));

        Assert.Empty(page.Stories);
        Assert.Equal(0, page.Total);
    }

    /// <summary>
    /// A search finds a story by the host of its link.
    /// </summary>
    [Fact]
    public void SearchFindsTheHostOfTheLink()
    {
        var page = Ask(
            Query("github.com"),
            Story(1, "A tool", url: "https://github.com/example/tool"),
            Story(2, "Other", url: "https://example.org/post"),
            Story(3, "No link", url: null));

        var found = Assert.Single(page.Stories);
        Assert.Equal("1", found.Id);
    }

    /// <summary>
    /// An exact match is found and the case does not matter.
    /// </summary>
    /// <param name="search">The search text.</param>
    [Theory]
    [InlineData("rust")]
    [InlineData("RUST")]
    public void ExactMatchIgnoresCase(string search)
    {
        var page = Ask(Query(search), Story(1, "Rust 2.0 released"), Story(2, "Other"));

        Assert.Equal(["Rust 2.0 released"], Titles(page));
    }

    /// <summary>
    /// A typo finds the story after the exact matches.
    /// </summary>
    [Fact]
    public void TypoMatchComesAfterExactMatch()
    {
        var page = Ask(
            Query("kubernets"),
            Story(1, "Why kubernets fails", minutes: 1),
            Story(2, "Kubernetes tips", minutes: 2));

        Assert.Equal(["Why kubernets fails", "Kubernetes tips"], Titles(page));
    }

    /// <summary>
    /// Exact matches come before fuzzy matches and each group follows the sort order.
    /// </summary>
    [Fact]
    public void ExactMatchesComeBeforeFuzzyMatchesEachInSortOrder()
    {
        var page = Ask(
            Query("rust"),
            Story(1, "Rost one", minutes: 4),
            Story(2, "Rust two", minutes: 1),
            Story(3, "Rost three", minutes: 3),
            Story(4, "Rust four", minutes: 2));

        Assert.Equal(["Rust four", "Rust two", "Rost one", "Rost three"], Titles(page));
    }

    /// <summary>
    /// The fuzzy group is skipped when exact matches fill a page.
    /// </summary>
    [Fact]
    public void FuzzyIsSkippedWhenExactMatchesFillPage()
    {
        var stories = new[] { Story(1, "Rust one"), Story(2, "Rust two"), Story(3, "Rost three") };

        var small = Ask(Query("rust", pageSize: 2), stories);
        var large = Ask(Query("rust", pageSize: 3), stories);

        Assert.Equal(2, small.Total);
        Assert.Equal(3, large.Total);
    }

    /// <summary>
    /// Every token must match the title.
    /// </summary>
    [Fact]
    public void EveryTokenMustMatch()
    {
        var page = Ask(Query("rost news"), Story(1, "Rust tips"), Story(2, "Rust news"));

        Assert.Equal(["Rust news"], Titles(page));
    }

    /// <summary>
    /// A search of 500 stories finds the one story that holds the word with a typo.
    /// </summary>
    [Fact]
    public void SearchOfFiveHundredStoriesFindsTheTypoMatch()
    {
        var random = new Random(1);
        var stories = Enumerable.Range(1, 500)
            .Select(id => Story(id, string.Join(' ', Enumerable.Range(0, 8).Select(_ => RandomWord(random))), id))
            .Append(Story(501, "typescript handbook", 501))
            .ToArray();

        var page = Ask(Query("typescrpt"), stories);

        Assert.Equal(["typescript handbook"], Titles(page));
    }

    private static string RandomWord(Random random)
    {
        return new string(Enumerable.Range(0, random.Next(3, 12)).Select(_ => (char)('a' + random.Next(26))).ToArray());
    }
}

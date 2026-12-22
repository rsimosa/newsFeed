using NewsFeed.Common;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the rule that marks a story as trending. A story needs at least 10 points and a rate of points per hour in the top 10 percent.
/// </summary>
public class StoriesQueryRulesTrendingTests : StoriesQueryRulesTestBase
{
    private static string[] TrendingIds(params Story[] stories)
    {
        var page = Ask(Query(trending: true), stories);
        return Ids(page);
    }

    private static Story[] Ten(int topPoints)
    {
        var stories = Enumerable.Range(1, 9).Select(id => Story(id, "Story " + id, minutes: -120, points: 5)).ToList();
        stories.Add(Story(10, "Top", minutes: -120, points: topPoints));
        return stories.ToArray();
    }

    /// <summary>
    /// Of ten stories only the one with the best rate is trending, and only when it has at least 10 points.
    /// </summary>
    /// <param name="topPoints">The points of the best story.</param>
    /// <param name="expected">The expected identifiers of the trending stories.</param>
    [Theory]
    [InlineData(40, new[] { "10" })]
    [InlineData(10, new[] { "10" })]
    [InlineData(9, new string[0])]
    public void TopPointsDecideWhetherTheBestStoryIsTrending(int topPoints, string[] expected)
    {
        var page = Ask(Query(trending: true), Ten(topPoints));

        Assert.Equal(expected, Ids(page));
        Assert.All(page.Stories, story => Assert.True(story.IsTrending));
    }

    /// <summary>
    /// Of eleven stories the best two are trending, because the top share is rounded up.
    /// </summary>
    [Fact]
    public void TopShareIsRoundedUp()
    {
        var stories = Enumerable.Range(1, 11).Select(id => Story(id, "Story " + id, minutes: -120, points: 10 + id)).ToArray();

        Assert.Equal(["10", "11"], TrendingIds(stories));
    }

    /// <summary>
    /// Stories with the same best rate are all trending.
    /// </summary>
    [Fact]
    public void StoriesWithTheSameBestRateAreAllTrending()
    {
        var stories = Ten(40);
        stories[8] = stories[8] with { Points = 40 };

        Assert.Equal(["9", "10"], TrendingIds(stories));
    }

    /// <summary>
    /// A story that is less than one hour old counts as one hour old.
    /// </summary>
    [Fact]
    public void AgeUnderOneHourCountsAsOneHour()
    {
        var young = Story(1, "Young", minutes: -1, points: 30);
        var old = Story(2, "Old", minutes: -120, points: 50);

        Assert.Equal(["1"], TrendingIds(young, old));
    }

    /// <summary>
    /// The rate is points per hour, so an old story with many points can lose to a young story with fewer points.
    /// </summary>
    [Fact]
    public void RateIsPointsPerHour()
    {
        var fast = Story(1, "Fast", minutes: -60, points: 30);
        var slow = Story(2, "Slow", minutes: -600, points: 100);

        Assert.Equal(["1"], TrendingIds(fast, slow));
    }

    /// <summary>
    /// A story that is not trending has no flag.
    /// </summary>
    [Fact]
    public void OtherStoriesHaveNoFlag()
    {
        var page = Ask(Query(), Ten(40));

        Assert.Equal(1, page.Stories.Count(story => story.IsTrending));
    }
}

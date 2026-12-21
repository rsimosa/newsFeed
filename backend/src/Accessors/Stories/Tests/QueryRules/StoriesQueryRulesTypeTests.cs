using NewsFeed.Common;
using static NewsFeed.Testing.StoriesTestData;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the type filter of the query rules.
/// </summary>
public class StoriesQueryRulesTypeTests : StoriesQueryRulesTestBase
{
    private static Story Poll(long id, string title = "Poll", int points = 0, string? url = null)
    {
        return Story(id, title, points: points, url: url) with { Type = StoryType.Poll };
    }

    private static Story Job(long id)
    {
        return Story(id, "Job") with { Type = StoryType.Job };
    }

    /// <summary>
    /// A query with no type keeps the stories of every type.
    /// </summary>
    [Fact]
    public void NullTypeKeepsAllTypes()
    {
        var page = Ask(Query(sort: StoriesSort.Rank), Story(1, "Story"), Job(2), Poll(3));

        Assert.Equal(["1", "2", "3"], Ids(page));
    }

    /// <summary>
    /// The type Poll keeps only the polls, and the type Job keeps only the jobs.
    /// </summary>
    /// <param name="type">The type to keep.</param>
    /// <param name="expected">The expected identifiers.</param>
    [Theory]
    [InlineData(StoryType.Poll, new[] { "3", "4" })]
    [InlineData(StoryType.Job, new[] { "2" })]
    [InlineData(StoryType.Story, new[] { "1" })]
    public void TypeKeepsOnlyThatType(StoryType type, string[] expected)
    {
        var page = Ask(Query(sort: StoriesSort.Rank, type: type), Story(1, "Story"), Job(2), Poll(3), Poll(4));

        Assert.Equal(expected, Ids(page));
        Assert.Equal(expected.Length, page.Total);
    }

    /// <summary>
    /// A poll has no link, so the link filter leaves an empty page with no total and no page count.
    /// </summary>
    [Fact]
    public void PollWithOnlyWithLinkGivesAnEmptyPage()
    {
        var page = Ask(Query(type: StoryType.Poll, onlyWithLink: true), Story(1, "Story"), Poll(2), Poll(3));

        Assert.Empty(page.Stories);
        Assert.Equal(0, page.Total);
        Assert.Equal(0, page.PageCount);
    }

    /// <summary>
    /// The trending filter keeps the trending polls, and the pool of the trending flag is the whole snapshot.
    /// </summary>
    [Fact]
    public void TrendingFlagOfAPollDoesNotDependOnTheType()
    {
        var stories = new List<Story> { Poll(1, points: 100), Poll(2, points: 5), Story(3, "Story", points: 50) };
        for (var id = 4; id <= 10; id++)
        {
            stories.Add(Story(id, "Story"));
        }

        var trendingPolls = Ask(Query(type: StoryType.Poll, trending: true), stories.ToArray());
        var polls = Ask(Query(type: StoryType.Poll, sort: StoriesSort.Rank), stories.ToArray());
        var all = Ask(Query(sort: StoriesSort.Rank), stories.ToArray());

        Assert.Equal(["1"], Ids(trendingPolls));
        Assert.Equal([true, false], polls.Stories.Select(story => story.IsTrending));
        Assert.Equal(all.Stories.Where(story => story.Type == StoryType.Poll).Select(story => story.IsTrending), polls.Stories.Select(story => story.IsTrending));
    }

    /// <summary>
    /// A story that trends in the whole snapshot keeps a poll from trending, also when the type leaves only polls.
    /// </summary>
    [Fact]
    public void PollsAreNotTrendingWhenAStoryOutranksThem()
    {
        var stories = new List<Story> { Poll(1, points: 100), Story(2, "Story", points: 500) };
        for (var id = 3; id <= 10; id++)
        {
            stories.Add(Story(id, "Story"));
        }

        var page = Ask(Query(type: StoryType.Poll, sort: StoriesSort.Rank), stories.ToArray());

        Assert.False(Assert.Single(page.Stories).IsTrending);
    }

    /// <summary>
    /// The search runs on the polls that the type filter leaves.
    /// </summary>
    [Fact]
    public void SearchKeepsTheMatchingPolls()
    {
        var page = Ask(Query("rust", type: StoryType.Poll), Poll(1, "Poll: Rust or Go?"), Poll(2, "Poll: Tabs or spaces?"), Story(3, "Rust news"));

        Assert.Equal(["1"], Ids(page));
    }

    /// <summary>
    /// The sort Points orders the polls by their points.
    /// </summary>
    [Fact]
    public void SortPointsOrdersThePolls()
    {
        var page = Ask(Query(type: StoryType.Poll, sort: StoriesSort.Points), Poll(1, points: 3), Poll(2, points: 9), Story(3, "Story", points: 50), Poll(4, points: 5));

        Assert.Equal(["2", "4", "1"], Ids(page));
    }

    /// <summary>
    /// The total and the page count include only the polls.
    /// </summary>
    [Fact]
    public void PagingCountsOnlyThePolls()
    {
        var page = Ask(Query(type: StoryType.Poll, pageSize: 2, page: 2, sort: StoriesSort.Rank), Poll(1), Story(2, "Story"), Poll(3), Story(4, "Story"), Poll(5));

        Assert.Equal(["5"], Ids(page));
        Assert.Equal(3, page.Total);
        Assert.Equal(2, page.PageCount);
    }
}

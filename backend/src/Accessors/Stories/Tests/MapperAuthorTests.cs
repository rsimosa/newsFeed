using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the profile that the mapper makes from a Hacker News user.
/// </summary>
public class MapperAuthorTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 1, 0, 0, 0, TimeSpan.Zero);

    private static AuthorProfile? Map(HnUserResponse? user, int maxItems = 100)
    {
        return Mapper.MapAuthor(user, maxItems, Now);
    }

    private static HnUserResponse User(string? about = null, long[]? submitted = null)
    {
        return new HnUserResponse
        {
            Id = "pg",
            Created = 1160418092,
            Karma = 42,
            About = about,
            Submitted = submitted,
        };
    }

    /// <summary>
    /// A null user, and a user with no id or a blank id, give no profile.
    /// </summary>
    /// <param name="id">The id of the user, or null.</param>
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    public void MissingIdGivesNoProfile(string? id)
    {
        Assert.Null(Map(new HnUserResponse
        {
            Id = id,
            Karma = 1,
        }));
    }

    /// <summary>
    /// A null user gives no profile.
    /// </summary>
    [Fact]
    public void NullUserGivesNoProfile()
    {
        Assert.Null(Map(null));
    }

    /// <summary>
    /// The mapper copies the fields and sets the fetch time.
    /// </summary>
    [Fact]
    public void FieldsAreCopied()
    {
        var profile = Map(User("Bug fixer.", [9, 8, 7]))!;

        Assert.Equal("pg", profile.Id);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1160418092), profile.Created);
        Assert.Equal(42, profile.Karma);
        Assert.Equal("Bug fixer.", profile.About);
        Assert.Equal(3, profile.SubmittedCount);
        Assert.Equal([9L, 8, 7], profile.RecentIds);
        Assert.Equal(Now, profile.FetchedAt);
        Assert.False(profile.IsStale);
    }

    /// <summary>
    /// A user with no submitted list has a count of 0 and no recent ids.
    /// </summary>
    [Fact]
    public void MissingSubmittedGivesAnEmptyList()
    {
        var profile = Map(User())!;

        Assert.Equal(0, profile.SubmittedCount);
        Assert.Empty(profile.RecentIds);
        Assert.Null(profile.About);
    }

    /// <summary>
    /// The recent ids hold at most the first items, and the count is the length of the whole list.
    /// </summary>
    /// <param name="max">The cap.</param>
    /// <param name="expected">The expected number of recent ids.</param>
    [Theory]
    [InlineData(2, 2)]
    [InlineData(5, 5)]
    [InlineData(6, 5)]
    public void RecentIdsAreCapped(int max, int expected)
    {
        var profile = Map(User(submitted: [5, 4, 3, 2, 1]), max)!;

        Assert.Equal(5, profile.SubmittedCount);
        Assert.Equal(expected, profile.RecentIds.Count);
        Assert.Equal(new long[] { 5, 4, 3, 2, 1 }.Take(expected), profile.RecentIds);
    }

    /// <summary>
    /// The about text becomes plain text: an http or https link gives its address, another link keeps its label, and the entities are decoded.
    /// </summary>
    /// <param name="html">The HTML of the about text.</param>
    /// <param name="expected">The expected plain text.</param>
    [Theory]
    [InlineData("see <a href=\"https://e.co/a\" rel=\"nofollow\">e.co</a> now", "see https://e.co/a now")]
    [InlineData("<a href=\"javascript:alert(1)\">click me</a>", "click me")]
    [InlineData("Tom &amp; Jerry&#x27;s &quot;x&quot;<p>next", "Tom & Jerry's \"x\" next")]
    [InlineData("  a   b  ", "a b")]
    public void AboutBecomesPlainText(string html, string expected)
    {
        Assert.Equal(expected, Map(User(html))!.About);
    }

    /// <summary>
    /// An about text with only white space or only tags gives null.
    /// </summary>
    /// <param name="html">The HTML of the about text.</param>
    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("<p>")]
    public void EmptyAboutIsNull(string html)
    {
        Assert.Null(Map(User(html))!.About);
    }

    /// <summary>
    /// An about text of 2000 characters stays, and a longer text is cut to 2000.
    /// </summary>
    /// <param name="length">The length of the text.</param>
    /// <param name="expected">The expected length.</param>
    [Theory]
    [InlineData(2000, 2000)]
    [InlineData(2001, 2000)]
    public void AboutIsCutAtTheLimit(int length, int expected)
    {
        Assert.Equal(expected, Map(User(new string('a', length)))!.About!.Length);
    }

    /// <summary>
    /// The cut does not split a surrogate pair at the edge.
    /// </summary>
    [Fact]
    public void CutDoesNotSplitASurrogatePair()
    {
        var about = new string('a', 1999) + "\ud83d\ude00";

        Assert.Equal(1999, Map(User(about))!.About!.Length);
    }
}

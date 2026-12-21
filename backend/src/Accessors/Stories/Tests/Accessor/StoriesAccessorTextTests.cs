using NewsFeed.Common;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the plain text that the stories accessor makes from the HTML text of an item.
/// </summary>
public class StoriesAccessorTextTests
{
    private static async Task<string?> TextOfAsync(string jsonText)
    {
        var body = $$"""{"id":1,"type":"story","by":"ann","time":1700000000,"title":"Hello","text":"{{jsonText}}"}""";
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[1]", _ => body));
        return Assert.Single(snapshot.Stories).Text;
    }

    /// <summary>
    /// The HTML text becomes plain text: tags go, a link gives its full address, a link that is not http or https keeps its label, a block tag becomes a space, entities are decoded, and white space is collapsed.
    /// </summary>
    /// <param name="jsonText">The JSON text.</param>
    /// <param name="expected">The expected plain text.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("a <a href=\\\"https://e.co\\\">link</a> <i>here</i>", "a https://e.co here")]
    [InlineData("see <a href=\\\"https:&#x2F;&#x2F;e.co&#x2F;a?x=1&amp;y=2\\\" rel=\\\"nofollow\\\">https:&#x2F;&#x2F;e.co&#x2F;a?x=1...</a> now", "see https://e.co/a?x=1&y=2 now")]
    [InlineData("<a href=\\\"javascript:alert(1)\\\">click me</a>", "click me")]
    [InlineData("one<p>two<br>three", "one two three")]
    [InlineData("Tom &amp; Jerry&#x27;s &quot;x&quot;", "Tom & Jerry's \"x\"")]
    [InlineData("  a   b\\n\\n c  ", "a b c")]
    public async Task TextIsNormalized(string jsonText, string expected)
    {
        Assert.Equal(expected, await TextOfAsync(jsonText));
    }

    /// <summary>
    /// A text with only white space or only tags gives no text.
    /// </summary>
    /// <param name="jsonText">The JSON text.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("<p>")]
    public async Task TextWithoutContentIsNull(string jsonText)
    {
        Assert.Null(await TextOfAsync(jsonText));
    }

    /// <summary>
    /// A text of 800 characters is kept and a longer text is cut to 800 characters.
    /// </summary>
    /// <param name="length">The length of the text.</param>
    /// <param name="expected">The expected length.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(800, 800)]
    [InlineData(801, 800)]
    public async Task LongTextIsCutAtTheLimit(int length, int expected)
    {
        var text = await TextOfAsync(new string('a', length));

        Assert.Equal(expected, text?.Length);
    }

    /// <summary>
    /// The cut does not split a surrogate pair.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task CutDoesNotSplitASurrogatePair()
    {
        var text = await TextOfAsync(new string('a', 799) + "\\ud83d\\ude00");

        Assert.Equal(799, text?.Length);
    }

    /// <summary>
    /// The cut of a title does not split a surrogate pair.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task TitleCutDoesNotSplitASurrogatePair()
    {
        var title = new string('a', 299) + "\\ud83d\\ude00";
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[1]", id => FakeHttpMessageHandler.ItemJson(id, title)));

        Assert.Equal(299, Assert.Single(snapshot.Stories).Title.Length);
    }
}

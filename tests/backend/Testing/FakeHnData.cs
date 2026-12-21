using System.Globalization;
using NewsFeed.Common;

namespace NewsFeed.Testing;

/// <summary>
/// Builders for the story numbers and the story lists that the fake Hacker News answers.
/// </summary>
public static class FakeHnData
{
    /// <summary>
    /// Builds the numbers from the first to the last number.
    /// </summary>
    /// <param name="first">The first number.</param>
    /// <param name="last">The last number.</param>
    /// <returns>The numbers.</returns>
    public static IReadOnlyList<long> Range(long first, long last)
    {
        return Enumerable.Range((int)first, (int)(last - first + 1)).Select(id => (long)id).ToList();
    }

    /// <summary>
    /// Builds the JSON body of a story list.
    /// </summary>
    /// <param name="ids">The story numbers.</param>
    /// <returns>The JSON body.</returns>
    public static string ListBody(IEnumerable<long> ids)
    {
        return "[" + string.Join(',', ids) + "]";
    }

    /// <summary>
    /// Gets the story numbers of stories that the accessor built.
    /// </summary>
    /// <param name="stories">The stories.</param>
    /// <returns>The numbers.</returns>
    public static IReadOnlyList<long> Ids(IEnumerable<Story> stories)
    {
        return stories.Select(story => long.Parse(story.Id, CultureInfo.InvariantCulture)).ToList();
    }
}

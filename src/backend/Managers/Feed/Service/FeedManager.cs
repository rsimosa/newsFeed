using System.Text.RegularExpressions;
using NewsFeed.Accessors;
using NewsFeed.Common;

namespace NewsFeed.Managers;

/// <summary>
/// Validates each request, then passes it to the accessor.
/// </summary>
/// <param name="accessor">The source of the data.</param>
public sealed partial class FeedManager(IStoriesAccessor accessor) : IFeedManager
{
    /// <summary>
    /// Matches a user name of letters, digits, underscores or dashes. The case counts, and \z stops a final line break from passing.
    /// </summary>
    /// <returns>The regular expression.</returns>
    [GeneratedRegex("^[A-Za-z0-9_-]+\\z")]
    private static partial Regex AuthorIdPattern();

    /// <summary>
    /// Checks that the author id has the form that Hacker News gives to a user name.
    /// </summary>
    /// <param name="id">The id from the request.</param>
    private static void ValidateAuthorId(string id)
    {
        if (id.Length > StoriesLimits.MaxAuthorIdLength || !AuthorIdPattern().IsMatch(id))
        {
            ThrowIfErrors(new Dictionary<string, string[]>
            {
                ["id"] = [$"The author id must have 1 to {StoriesLimits.MaxAuthorIdLength} letters, digits, underscores or dashes."],
            });
        }
    }

    /// <summary>
    /// Throws a request-not-valid exception when the errors list has an entry.
    /// </summary>
    /// <param name="errors">The messages of each field that is not valid.</param>
    private static void ThrowIfErrors(Dictionary<string, string[]> errors)
    {
        if (errors.Count > 0)
        {
            throw new RequestNotValidException(errors);
        }
    }
}

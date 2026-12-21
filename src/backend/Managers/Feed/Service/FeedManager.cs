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

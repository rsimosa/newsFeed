using NewsFeed.Accessors;

namespace NewsFeed.Managers;

/// <summary>
/// Validates each request, then passes it to the accessor.
/// </summary>
/// <param name="accessor">The source of the data.</param>
public sealed partial class FeedManager(IStoriesAccessor accessor) : IFeedManager
{
}

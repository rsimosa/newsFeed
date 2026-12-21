using NewsFeed.Accessors;
using NSubstitute;

namespace NewsFeed.Managers.Tests;

/// <summary>
/// The fake and the manager that the tests of the feed manager share. The test runner builds a new instance for each test.
/// </summary>
public abstract class FeedManagerTestBase
{
    /// <summary>
    /// The fake accessor.
    /// </summary>
    protected IStoriesAccessor Accessor { get; } = Substitute.For<IStoriesAccessor>();

    /// <summary>
    /// Creates the manager on the fake accessor.
    /// </summary>
    /// <returns>The manager.</returns>
    protected FeedManager CreateManager()
    {
        return new FeedManager(Accessor);
    }
}

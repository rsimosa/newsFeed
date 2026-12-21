using NewsFeed.Common;
using NewsFeed.Testing;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// The helper that the tests of the query rules share.
/// </summary>
public abstract class StoriesQueryRulesTestBase
{
    /// <summary>
    /// Asks the query rules for a page of the stories.
    /// </summary>
    /// <param name="query">The query.</param>
    /// <param name="stories">The stories.</param>
    /// <returns>The page.</returns>
    protected static StoriesPage Ask(StoriesQuery query, params Story[] stories)
    {
        return StoriesQueryRules.GetPage(new StoriesSnapshot
        {
            Stories = stories,
            FetchedAt = StoriesTestData.Start,
        }, query);
    }
}

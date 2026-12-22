namespace NewsFeed.Testing;

/// <summary>
/// The configuration values that appsettings.json gives the app. The tests of the accessors have no appsettings.json.
/// </summary>
public static class TestSettings
{
    /// <summary>
    /// Adds the address of the news source, the prefix of the discussion link, and the size of the cache to the given values.
    /// </summary>
    /// <param name="settings">The values of the test, or null.</param>
    /// <returns>The values of the test on top of the addresses and the cache size.</returns>
    public static Dictionary<string, string?> WithAddresses(Dictionary<string, string?>? settings)
    {
        var all = new Dictionary<string, string?>
        {
            ["HackerNews:BaseUrl"] = "https://hacker-news.firebaseio.com/v0/",
            ["Stories:DiscussionUrlPrefix"] = "https://news.ycombinator.com/item?id=",
            ["Cache:MaxEntries"] = "10000",
        };
        foreach (var pair in settings ?? [])
        {
            all[pair.Key] = pair.Value;
        }

        return all;
    }
}

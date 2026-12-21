using NewsFeed.Common;

namespace NewsFeed.Accessors;

internal static partial class StoriesQueryRules
{
    /// <summary>
    /// Finds the stories that gain points fast. The age counts from the snapshot time, with 1 hour as the minimum.
    /// A story is trending with at least 10 points and a rate of points per hour at or above the rate that the top 10 percent of the snapshot set, rounded up.
    /// </summary>
    /// <param name="snapshot">The whole snapshot of the feed.</param>
    /// <returns>The identifiers of the trending stories. The set is empty for an empty snapshot.</returns>
    private static HashSet<string> FindTrendingIds(StoriesSnapshot snapshot)
    {
        var rates = snapshot.Stories
            .Select(story => (story, rate: story.Points / Math.Max(MinimumHours, (snapshot.FetchedAt - story.Time).TotalHours)))
            .ToList();
        if (rates.Count == 0)
        {
            return [];
        }

        var topCount = (int)Math.Ceiling(rates.Count * TopShare);
        var threshold = rates.Select(entry => entry.rate).OrderDescending().ElementAt(topCount - 1);
        return rates
            .Where(entry => entry.story.Points >= MinimumPoints && entry.rate >= threshold)
            .Select(entry => entry.story.Id)
            .ToHashSet();
    }
}

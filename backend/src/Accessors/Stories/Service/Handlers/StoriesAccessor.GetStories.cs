using NewsFeed.Common;

namespace NewsFeed.Accessors;

public sealed partial class StoriesAccessor
{
    /// <inheritdoc />
    public async Task<GetFeedStoriesResult> GetStoriesAsync(GetFeedStoriesCriteria criteria)
    {
        var snapshot = await GetSnapshotAsync(criteria.Query.Feed, criteria.Cancellation);
        return new GetFeedStoriesResult { Page = StoriesQueryRules.GetPage(snapshot, criteria.Query) };
    }
}

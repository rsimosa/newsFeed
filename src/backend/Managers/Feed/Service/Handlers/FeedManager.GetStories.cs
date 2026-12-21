using NewsFeed.Accessors;

namespace NewsFeed.Managers;

public sealed partial class FeedManager
{
    /// <inheritdoc />
    public async Task<GetStoriesResult> GetStoriesAsync(GetStoriesCriteria criteria)
    {
        var result = await accessor.GetStoriesAsync(new GetFeedStoriesCriteria
        {
            Query = criteria.Query,
            Cancellation = criteria.Cancellation,
        });
        return new GetStoriesResult { Page = result.Page };
    }
}

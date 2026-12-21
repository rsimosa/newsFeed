using NewsFeed.Common;

namespace NewsFeed.Accessors;

public sealed partial class StoriesAccessor
{
    /// <inheritdoc />
    public async Task<GetFeedStoriesResult> GetStoriesAsync(GetFeedStoriesCriteria criteria)
    {
        var query = criteria.Query;
        var snapshot = await GetSnapshotAsync(FeedKind.Top, criteria.Cancellation);
        var total = snapshot.Stories.Count;
        var pageCount = 0;
        if (total > 0)
        {
            pageCount = (total + query.PageSize - 1) / query.PageSize;
        }

        return new GetFeedStoriesResult
        {
            Page = new StoriesPage
            {
                Stories = snapshot.Stories.Take(query.PageSize).ToList(),
                Total = total,
                PageCount = pageCount,
                Page = 1,
                PageSize = query.PageSize,
                UpdatedAt = snapshot.FetchedAt,
                IsStale = snapshot.IsStale,
            },
        };
    }
}

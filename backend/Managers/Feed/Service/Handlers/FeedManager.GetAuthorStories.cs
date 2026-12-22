using NewsFeed.Accessors;

namespace NewsFeed.Managers;

public sealed partial class FeedManager
{
    /// <inheritdoc />
    public async Task<GetAuthorStoriesResult> GetAuthorStoriesAsync(GetAuthorStoriesCriteria criteria)
    {
        ValidateAuthorId(criteria.Id);
        Validate(criteria.Query);
        var result = await accessor.GetAuthorStoriesAsync(new GetAuthorStoriesPageCriteria
        {
            Id = criteria.Id,
            Query = criteria.Query,
            Cancellation = criteria.Cancellation,
        });
        return new GetAuthorStoriesResult { Page = result.Page };
    }
}

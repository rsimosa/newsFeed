using NewsFeed.Accessors;

namespace NewsFeed.Managers;

public sealed partial class FeedManager
{
    /// <inheritdoc />
    public async Task<GetAuthorResult> GetAuthorAsync(GetAuthorCriteria criteria)
    {
        ValidateAuthorId(criteria.Id);
        var result = await accessor.GetAuthorAsync(new GetAuthorProfileCriteria
        {
            Id = criteria.Id,
            Cancellation = criteria.Cancellation,
        });
        return new GetAuthorResult { Profile = result.Profile };
    }
}

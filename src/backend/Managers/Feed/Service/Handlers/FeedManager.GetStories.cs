using NewsFeed.Accessors;
using NewsFeed.Common;

namespace NewsFeed.Managers;

public sealed partial class FeedManager
{
    /// <inheritdoc />
    public async Task<GetStoriesResult> GetStoriesAsync(GetStoriesCriteria criteria)
    {
        Validate(criteria.Query);
        var result = await accessor.GetStoriesAsync(new GetFeedStoriesCriteria
        {
            Query = criteria.Query,
            Cancellation = criteria.Cancellation,
        });
        return new GetStoriesResult { Page = result.Page };
    }

    private static void Validate(StoriesQuery query)
    {
        var errors = new Dictionary<string, string[]>();
        if (query.Page < 1 || query.Page > StoriesLimits.MaxPage)
        {
            errors["page"] = [$"The page must be between 1 and {StoriesLimits.MaxPage}."];
        }

        if (query.PageSize < 1 || query.PageSize > StoriesLimits.MaxPageSize)
        {
            errors["pageSize"] = [$"The page size must be between 1 and {StoriesLimits.MaxPageSize}."];
        }

        if (query.Search is { Length: > StoriesLimits.MaxSearchLength })
        {
            errors["search"] = [$"The search text must have at most {StoriesLimits.MaxSearchLength} characters."];
        }

        if (!Enum.IsDefined(query.Sort))
        {
            errors["sort"] = ["The sort order is not known."];
        }

        if (!Enum.IsDefined(query.Feed))
        {
            errors["feed"] = ["The feed is not known."];
        }

        if (query.Type is { } type && !Enum.IsDefined(type))
        {
            errors["type"] = ["The type is not known."];
        }

        ThrowIfErrors(errors);
    }
}

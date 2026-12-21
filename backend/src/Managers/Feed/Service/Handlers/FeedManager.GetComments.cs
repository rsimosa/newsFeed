using NewsFeed.Accessors;
using NewsFeed.Common;

namespace NewsFeed.Managers;

public sealed partial class FeedManager
{
    /// <inheritdoc />
    public async Task<GetCommentsResult> GetCommentsAsync(GetCommentsCriteria criteria)
    {
        ValidateStoryId(criteria.StoryId);
        var result = await accessor.GetCommentsAsync(new GetStoryCommentsCriteria
        {
            StoryId = criteria.StoryId,
            Limit = StoriesLimits.CommentLimit,
            Cancellation = criteria.Cancellation,
        });
        return new GetCommentsResult { Comments = result.Comments };
    }

    /// <summary>
    /// Checks that the story id is in the range that Hacker News uses.
    /// </summary>
    /// <param name="storyId">The id from the request.</param>
    private static void ValidateStoryId(long storyId)
    {
        var errors = new Dictionary<string, string[]>();
        if (storyId < 0 || storyId > StoriesLimits.MaxStoryId)
        {
            errors["id"] = [$"The id must be between 0 and {StoriesLimits.MaxStoryId:0}."];
        }

        ThrowIfErrors(errors);
    }
}

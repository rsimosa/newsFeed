using NewsFeed.Common;

namespace NewsFeed.Accessors;

internal static partial class StoriesQueryRules
{
    /// <summary>
    /// Orders the stories by the sort. Rank keeps the feed order. Newest and Oldest order by the story time. Points and Comments order from the largest number.
    /// A tie keeps the feed order.
    /// </summary>
    /// <param name="stories">The stories.</param>
    /// <param name="sort">The sort.</param>
    /// <returns>The ordered stories.</returns>
    private static IEnumerable<Story> Order(IEnumerable<Story> stories, StoriesSort sort)
    {
        switch (sort)
        {
            case StoriesSort.Newest:
                return stories.OrderByDescending(story => story.Time).ThenBy(story => story.Rank);
            case StoriesSort.Oldest:
                return stories.OrderBy(story => story.Time).ThenBy(story => story.Rank);
            case StoriesSort.Points:
                return stories.OrderByDescending(story => story.Points).ThenBy(story => story.Rank);
            case StoriesSort.Comments:
                return stories.OrderByDescending(story => story.CommentCount).ThenBy(story => story.Rank);
            default:
                return stories.OrderBy(story => story.Rank);
        }
    }
}

using NewsFeed.Api.Contracts;
using NewsFeed.Common;
using NewsFeed.Managers;

namespace NewsFeed.Api;

/// <summary>
/// Maps between the contracts of the API and the models of the layers below.
/// </summary>
public static class StoriesMapper
{
    /// <summary>
    /// Maps the request to the query of the Services layer.    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>The query.</returns>
    public static StoriesQuery ToQuery(StoriesRequest request)
    {
        return new StoriesQuery
        {
            Feed = request.Feed,
            Trending = request.Trending,
            Page = request.Page,
            PageSize = request.PageSize,
            Sort = request.Sort,
            Search = request.Search,
            OnlyWithLink = request.HasLink,
            Type = request.Type,
        };
    }

    /// <summary>
    /// Maps a page of stories to a response.
    /// </summary>
    /// <param name="page">The page.</param>
    /// <returns>The response.</returns>
    public static StoriesResponse ToResponse(StoriesPage page)
    {
        return new StoriesResponse
        {
            Items = page.Stories.Select(ToResponse).ToList(),
            Total = page.Total,
            Page = page.Page,
            PageSize = page.PageSize,
            PageCount = page.PageCount,
            UpdatedAt = page.UpdatedAt,
            IsStale = page.IsStale,
        };
    }

    /// <summary>
    /// Maps the comments of a story to a response.
    /// </summary>
    /// <param name="result">The comments.</param>
    /// <returns>The response.</returns>
    public static CommentsResponse ToCommentsResponse(GetCommentsResult result)
    {
        return new CommentsResponse
        {
            Items = result.Comments.Select(comment => new CommentResponse
            {
                Id = comment.Id,
                Author = comment.Author,
                Time = comment.Time,
                Text = comment.Text,
            }).ToList(),
        };
    }

    private static StoryResponse ToResponse(Story story)
    {
        return new StoryResponse
        {
            Id = story.Id,
            Rank = story.Rank,
            Title = story.Title,
            Url = story.Url,
            Author = story.Author,
            Time = story.Time,
            Points = story.Points,
            CommentCount = story.CommentCount,
            DiscussionUrl = story.DiscussionUrl,
            Text = story.Text,
            IsTrending = story.IsTrending,
            Type = story.Type,
            Poll = ToPollResponse(story.Poll),
        };
    }

    private static PollResponse? ToPollResponse(Poll? poll)
    {
        if (poll is null)
        {
            return null;
        }

        return new PollResponse
        {
            Options = poll.Options.Select(option => new PollOptionResponse
            {
                Id = option.Id,
                Text = option.Text,
                Votes = option.Votes,
            }).ToList(),
            OptionCount = poll.OptionCount,
        };
    }
}

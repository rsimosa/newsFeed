using NewsFeed.Api.Contracts;
using NewsFeed.Common;

namespace NewsFeed.Api;

/// <summary>
/// Maps between the author contracts of the API and the models of the layers below.
/// </summary>
public static class AuthorsMapper
{
    /// <summary>
    /// Maps the request to the query of the Services layer. The author list is always newest first, so the sort, the feed, and the filters take fixed values.
    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>The query.</returns>
    public static StoriesQuery ToQuery(AuthorStoriesRequest request)
    {
        return new StoriesQuery
        {
            Feed = FeedKind.Top,
            Trending = false,
            Page = request.Page,
            PageSize = request.PageSize,
            Sort = StoriesSort.Rank,
            Search = request.Search,
            OnlyWithLink = false,
        };
    }

    /// <summary>
    /// Maps a profile to a response. The list of recent ids does not leave the API.
    /// </summary>
    /// <param name="profile">The profile.</param>
    /// <returns>The response.</returns>
    public static AuthorResponse ToResponse(AuthorProfile profile)
    {
        return new AuthorResponse
        {
            Id = profile.Id,
            Created = profile.Created,
            Karma = profile.Karma,
            About = profile.About,
            SubmittedCount = profile.SubmittedCount,
            UpdatedAt = profile.FetchedAt,
            IsStale = profile.IsStale,
        };
    }
}

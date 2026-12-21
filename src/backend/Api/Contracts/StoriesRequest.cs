using Microsoft.AspNetCore.Mvc;
using NewsFeed.Common;

namespace NewsFeed.Api.Contracts;

/// <summary>
/// The query string of the stories endpoint. The manager checks the values.
/// </summary>
public sealed class StoriesRequest
{
    /// <summary>
    /// The page number, from 1.
    /// </summary>
    [FromQuery(Name = "page")]
    public int Page { get; init; } = 1;

    /// <summary>
    /// The number of stories on a page.
    /// </summary>
    [FromQuery(Name = "pageSize")]
    public int PageSize { get; init; } = StoriesLimits.DefaultPageSize;

    /// <summary>
    /// The feed.
    /// </summary>
    [FromQuery(Name = "feed")]
    public FeedKind Feed { get; init; } = FeedKind.Top;

    /// <summary>
    /// True to keep only the trending stories.
    /// </summary>
    [FromQuery(Name = "trending")]
    public bool Trending { get; init; }
}

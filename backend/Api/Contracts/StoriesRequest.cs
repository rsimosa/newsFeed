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
    /// The search text.
    /// </summary>
    [FromQuery(Name = "search")]
    public string? Search { get; init; }

    /// <summary>
    /// The sort order.
    /// </summary>
    [FromQuery(Name = "sort")]
    public StoriesSort Sort { get; init; } = StoriesSort.Rank;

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

    /// <summary>
    /// True to keep only the stories that have a link.
    /// </summary>
    [FromQuery(Name = "hasLink")]
    public bool HasLink { get; init; }

    /// <summary>
    /// The type of the stories to keep, or null to keep every type.
    /// </summary>
    [FromQuery(Name = "type")]
    public StoryType? Type { get; init; }
}

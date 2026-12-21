using Microsoft.AspNetCore.Mvc;
using NewsFeed.Common;

namespace NewsFeed.Api.Contracts;

/// <summary>
/// The query string of the author stories endpoint. The manager checks the values.
/// </summary>
public sealed class AuthorStoriesRequest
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
}

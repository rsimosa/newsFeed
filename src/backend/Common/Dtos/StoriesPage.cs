namespace NewsFeed.Common;

/// <summary>
/// One page of the stories that match a query.
/// </summary>
public sealed record StoriesPage
{
    /// <summary>
    /// The stories of the page. The list is empty after the last page.
    /// </summary>
    public required IReadOnlyList<Story> Stories { get; init; }

    /// <summary>
    /// The number of stories that match the query on all pages.
    /// </summary>
    public required int Total { get; init; }

    /// <summary>
    /// The number of pages, or 0 when no story matches.
    /// </summary>
    public required int PageCount { get; init; }

    /// <summary>
    /// The page number of the query.
    /// </summary>
    public required int Page { get; init; }

    /// <summary>
    /// The page size of the query.
    /// </summary>
    public required int PageSize { get; init; }

    /// <summary>
    /// The time when the snapshot was last confirmed by the source.
    /// </summary>
    public required DateTimeOffset UpdatedAt { get; init; }

    /// <summary>
    /// True when the page comes from the last good snapshot because Hacker News did not answer.
    /// </summary>
    public bool IsStale { get; init; }

}

namespace NewsFeed.Api.Contracts;

/// <summary>
/// One page of stories in a response.
/// </summary>
public sealed record StoriesResponse
{
    /// <summary>
    /// The stories of the page. The list is empty after the last page.
    /// </summary>
    public required IReadOnlyList<StoryResponse> Items { get; init; }

    /// <summary>
    /// The number of stories that match the query on all pages.
    /// </summary>
    public required int Total { get; init; }

    /// <summary>
    /// The page number.
    /// </summary>
    public required int Page { get; init; }

    /// <summary>
    /// The page size.
    /// </summary>
    public required int PageSize { get; init; }

    /// <summary>
    /// The number of pages, or 0 when no story matches.
    /// </summary>
    public required int PageCount { get; init; }

    /// <summary>
    /// The time when the snapshot was last confirmed by the source.
    /// </summary>
    public required DateTimeOffset UpdatedAt { get; init; }

    /// <summary>
    /// True when Hacker News did not answer and the page comes from the last good snapshot. <see cref="UpdatedAt"/> then shows its age.
    /// </summary>
    public bool IsStale { get; init; }

}

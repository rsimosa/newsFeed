namespace NewsFeed.Common;

/// <summary>
/// The question that a client asks about the stories.
/// </summary>
public sealed record StoriesQuery
{
    /// <summary>
    /// The feed of the source.
    /// </summary>
    public required FeedKind Feed { get; init; }

    /// <summary>
    /// True to keep only the trending stories.
    /// </summary>
    public required bool Trending { get; init; }

    /// <summary>
    /// The page number, from 1.
    /// </summary>
    public required int Page { get; init; }

    /// <summary>
    /// The number of stories in a page, from 1 to <see cref="StoriesLimits.MaxPageSize"/>.
    /// </summary>
    public required int PageSize { get; init; }

    /// <summary>
    /// The text to search in the titles, or null for no search.
    /// </summary>
    public string? Search { get; init; }

    /// <summary>
    /// The order of the stories.
    /// </summary>
    public required StoriesSort Sort { get; init; }

    /// <summary>
    /// True to keep only the stories that have a link.
    /// </summary>
    public required bool OnlyWithLink { get; init; }

    /// <summary>
    /// The type of the stories to keep, or null to keep every type.
    /// </summary>
    public StoryType? Type { get; init; }
}

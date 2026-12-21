namespace NewsFeed.Accessors;

/// <summary>
/// The fields of a Hacker News item that the client reads.
/// </summary>
public sealed record HnItemResponse
{
    /// <summary>
    /// The item number.
    /// </summary>
    public long Id { get; init; }

    /// <summary>
    /// The item type, for example story.
    /// </summary>
    public string? Type { get; init; }

    /// <summary>
    /// The user name of the author.
    /// </summary>
    public string? By { get; init; }

    /// <summary>
    /// The creation time in Unix seconds.
    /// </summary>
    public long Time { get; init; }

    /// <summary>
    /// The title.
    /// </summary>
    public string? Title { get; init; }

    /// <summary>
    /// The link.
    /// </summary>
    public string? Url { get; init; }

    /// <summary>
    /// The text as HTML.
    /// </summary>
    public string? Text { get; init; }

    /// <summary>
    /// The points.
    /// </summary>
    public int Score { get; init; }

    /// <summary>
    /// The numbers of the direct comments in ranked order, or null when the item has none.
    /// </summary>
    public long[]? Kids { get; init; }

    /// <summary>
    /// The ids of the poll options, in display order, or null.
    /// </summary>
    public long[]? Parts { get; init; }

    /// <summary>
    /// The id of the poll of a poll option.
    /// </summary>
    public long Poll { get; init; }

    /// <summary>
    /// The number of comments.
    /// </summary>
    public int Descendants { get; init; }

    /// <summary>
    /// True when the item is deleted.
    /// </summary>
    public bool Deleted { get; init; }

    /// <summary>
    /// True when the item is dead.
    /// </summary>
    public bool Dead { get; init; }
}

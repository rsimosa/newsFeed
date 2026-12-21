namespace NewsFeed.Common;

/// <summary>
/// One comment of a story with only the fields that the app shows.
/// </summary>
public sealed record Comment
{
    /// <summary>
    /// The identifier of the comment, for example 456, the number that Hacker News gives.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// The user name of the author.
    /// </summary>
    public required string Author { get; init; }

    /// <summary>
    /// The time when the comment was posted.
    /// </summary>
    public required DateTimeOffset Time { get; init; }

    /// <summary>
    /// The text of the comment as plain text with at most 600 characters.
    /// </summary>
    public required string Text { get; init; }
}

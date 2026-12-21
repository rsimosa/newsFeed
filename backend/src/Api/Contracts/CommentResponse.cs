namespace NewsFeed.Api.Contracts;

/// <summary>
/// One comment in a response.
/// </summary>
public sealed record CommentResponse
{
    /// <summary>
    /// The identifier of the comment, for example 456.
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

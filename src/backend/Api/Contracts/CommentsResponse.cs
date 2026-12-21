namespace NewsFeed.Api.Contracts;

/// <summary>
/// The first comments of a story in a response.
/// </summary>
public sealed record CommentsResponse
{
    /// <summary>
    /// The comments in ranked order. The list is empty when the story has none.
    /// </summary>
    public required IReadOnlyList<CommentResponse> Items { get; init; }
}

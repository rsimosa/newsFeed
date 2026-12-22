namespace NewsFeed.Api.Contracts;

/// <summary>
/// One option of a poll in a response.
/// </summary>
public sealed record PollOptionResponse
{
    /// <summary>
    /// The identifier of the option.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// The text of the option as plain text.
    /// </summary>
    public required string Text { get; init; }

    /// <summary>
    /// The votes of the option.
    /// </summary>
    public required int Votes { get; init; }
}

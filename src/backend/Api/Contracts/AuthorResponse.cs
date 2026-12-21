namespace NewsFeed.Api.Contracts;

/// <summary>
/// The profile of an author in a response.
/// </summary>
public sealed record AuthorResponse
{
    /// <summary>
    /// The Hacker News user name, with its case.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// The time when the account was created.
    /// </summary>
    public required DateTimeOffset Created { get; init; }

    /// <summary>
    /// The karma.
    /// </summary>
    public required int Karma { get; init; }

    /// <summary>
    /// The self description as plain text, or null when the author wrote none.
    /// </summary>
    public string? About { get; init; }

    /// <summary>
    /// The number of stories and comments that the author submitted.
    /// </summary>
    public required int SubmittedCount { get; init; }

    /// <summary>
    /// The time when the profile was last confirmed by the source.
    /// </summary>
    public required DateTimeOffset UpdatedAt { get; init; }

    /// <summary>
    /// True when Hacker News did not answer and the profile is the last good one. <see cref="UpdatedAt"/> then shows its age.
    /// </summary>
    public bool IsStale { get; init; }
}

namespace NewsFeed.Accessors;

/// <summary>
/// The fields of a Hacker News user that the client reads.
/// </summary>
public sealed record HnUserResponse
{
    /// <summary>
    /// The user name. It keeps its case.
    /// </summary>
    public string? Id { get; init; }

    /// <summary>
    /// The creation time of the account in Unix seconds.
    /// </summary>
    public long Created { get; init; }

    /// <summary>
    /// The karma.
    /// </summary>
    public int Karma { get; init; }

    /// <summary>
    /// The self description as HTML, or null when the user wrote none.
    /// </summary>
    public string? About { get; init; }

    /// <summary>
    /// The numbers of the stories and comments of the user, newest first, or null when the user has none.
    /// </summary>
    public long[]? Submitted { get; init; }
}

using System.ComponentModel;

namespace NewsFeed.Common;

/// <summary>
/// The profile of one author at one point in time.
/// </summary>
[ImmutableObject(true)]
public sealed record AuthorProfile
{
    /// <summary>
    /// The user name, with the case that Hacker News keeps.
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
    /// The numbers of the newest items of the author, newest first. The list holds at most the first <c>Stories:MaxAuthorItems</c> numbers.
    /// </summary>
    public required IReadOnlyList<long> RecentIds { get; init; }

    /// <summary>
    /// The time when the profile was loaded from the source.
    /// </summary>
    public required DateTimeOffset FetchedAt { get; init; }

    /// <summary>
    /// True when Hacker News did not answer and this is the last good profile.
    /// </summary>
    public bool IsStale { get; init; }
}

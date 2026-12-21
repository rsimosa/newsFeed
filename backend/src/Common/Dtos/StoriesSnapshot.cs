using System.ComponentModel;

namespace NewsFeed.Common;

/// <summary>
/// The stories of one feed at one point in time.
/// </summary>
[ImmutableObject(true)]
public sealed record StoriesSnapshot
{
    /// <summary>
    /// The stories in feed order, with their ranks.
    /// </summary>
    public required IReadOnlyList<Story> Stories { get; init; }

    /// <summary>
    /// The time when the stories were loaded from the source.
    /// </summary>
    public required DateTimeOffset FetchedAt { get; init; }

    /// <summary>
    /// True when Hacker News did not answer and this is the last good snapshot.
    /// </summary>
    public bool IsStale { get; init; }
}

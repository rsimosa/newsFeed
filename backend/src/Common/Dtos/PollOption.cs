using System.ComponentModel;

namespace NewsFeed.Common;

/// <summary>
/// One option of a poll, with its votes.
/// </summary>
[ImmutableObject(true)]
public sealed record PollOption
{
    /// <summary>
    /// The identifier of the option, the number that Hacker News gives.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// The text of the option as plain text.
    /// </summary>
    public required string Text { get; init; }

    /// <summary>
    /// The votes of the option, the score that Hacker News gives.
    /// </summary>
    public required int Votes { get; init; }
}

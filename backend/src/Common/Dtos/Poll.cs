using System.ComponentModel;

namespace NewsFeed.Common;

/// <summary>
/// The options of a poll. The accessor fills the options when it loads the feed.
/// </summary>
[ImmutableObject(true)]
public sealed record Poll
{
    /// <summary>
    /// The ids of the first options of the poll, in display order. The accessor reads the options with them.
    /// </summary>
    public required IReadOnlyList<long> OptionIds { get; init; }

    /// <summary>
    /// The number of options that the poll has, also when the app keeps fewer.
    /// </summary>
    public required int OptionCount { get; init; }

    /// <summary>
    /// The options that loaded, in display order. An option that failed or is not valid is left out.
    /// </summary>
    public IReadOnlyList<PollOption> Options { get; init; } = [];
}

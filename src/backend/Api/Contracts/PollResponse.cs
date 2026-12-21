namespace NewsFeed.Api.Contracts;

/// <summary>
/// The options of a poll in a response.
/// </summary>
public sealed record PollResponse
{
    /// <summary>
    /// The options that the app keeps, in display order.
    /// </summary>
    public required IReadOnlyList<PollOptionResponse> Options { get; init; }

    /// <summary>
    /// The number of options that the poll has, also when the app keeps fewer.
    /// </summary>
    public required int OptionCount { get; init; }
}

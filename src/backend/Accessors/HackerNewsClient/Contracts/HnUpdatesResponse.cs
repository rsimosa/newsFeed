namespace NewsFeed.Accessors;

/// <summary>
/// The answer of updates.json: the items that changed lately.
/// </summary>
public sealed record HnUpdatesResponse
{
    /// <summary>
    /// The numbers of the items that changed.
    /// </summary>
    public required long[] Items { get; init; }
}

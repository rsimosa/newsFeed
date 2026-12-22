using NewsFeed.Common;

namespace NewsFeed.Utilities;

/// <summary>
/// The input of a refresh of a kept result.
/// </summary>
/// <typeparam name="T">The type of the value.</typeparam>
public sealed record UpdateCacheCriteria<T> : CriteriaBase
{
    /// <summary>
    /// The key.
    /// </summary>
    public required string Key { get; init; }

    /// <summary>
    /// Gets the data. It does not stop when one caller stops.
    /// </summary>
    public required Func<CancellationToken, Task<T>> Fetch { get; init; }

    /// <summary>
    /// The time in which the new data is fresh.
    /// </summary>
    public required TimeSpan FreshFor { get; init; }
}

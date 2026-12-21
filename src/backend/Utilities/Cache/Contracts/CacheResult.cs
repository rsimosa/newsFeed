namespace NewsFeed.Utilities;

/// <summary>
/// A kept result.
/// </summary>
/// <typeparam name="T">The type of the value.</typeparam>
/// <param name="Value">The value.</param>
/// <param name="IsStale">True when the value is older than its fresh time.</param>
/// <param name="StoredAt">The time when the value was kept.</param>
public sealed record CacheResult<T>(T Value, bool IsStale, DateTimeOffset StoredAt);

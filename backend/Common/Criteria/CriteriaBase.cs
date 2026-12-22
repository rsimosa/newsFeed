namespace NewsFeed.Common;

/// <summary>
/// The base of every criteria record. A criteria record holds the input of one service operation.
/// </summary>
public abstract record CriteriaBase
{
    /// <summary>
    /// A token that cancels the operation.
    /// </summary>
    public CancellationToken Cancellation { get; init; }
}

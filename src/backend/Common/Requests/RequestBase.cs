namespace NewsFeed.Common;

/// <summary>
/// The base of every request record. A request record holds the input of one call to a service outside the app.
/// </summary>
public abstract record RequestBase
{
    /// <summary>
    /// A token that cancels the request.
    /// </summary>
    public CancellationToken Cancellation { get; init; }
}

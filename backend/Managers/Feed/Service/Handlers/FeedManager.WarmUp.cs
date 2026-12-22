namespace NewsFeed.Managers;

public sealed partial class FeedManager
{
    /// <inheritdoc />
    public Task WarmUpAsync(CancellationToken cancellationToken)
    {
        return accessor.WarmUpAsync(cancellationToken);
    }
}

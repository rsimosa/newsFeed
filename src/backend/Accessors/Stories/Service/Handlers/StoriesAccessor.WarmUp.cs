using NewsFeed.Common;

namespace NewsFeed.Accessors;

public sealed partial class StoriesAccessor
{
    /// <inheritdoc />
    public Task WarmUpAsync(CancellationToken cancellationToken)
    {
        return Task.WhenAll(Enum.GetValues<FeedKind>().Select(feed => WarmUpFeedAsync(feed, cancellationToken)));
    }

    private async Task WarmUpFeedAsync(FeedKind feed, CancellationToken cancellationToken)
    {
        try
        {
            await GetSnapshotAsync(feed, cancellationToken);
        }
        catch (NewsFeedException exception)
        {
            log.Warning(exception, "{Feed}: the warm-up failed. The feed loads on its first request.", feed);
        }
    }
}

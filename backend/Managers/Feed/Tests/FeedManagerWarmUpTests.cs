using NewsFeed.Common;
using NSubstitute;

namespace NewsFeed.Managers.Tests;

/// <summary>
/// Tests for the warm-up of the feed manager.
/// </summary>
public class FeedManagerWarmUpTests : FeedManagerTestBase
{
    /// <summary>
    /// The warm-up asks the accessor one time and does not loop over the feeds.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task WarmUpCallsTheAccessorOneTime()
    {
        using var source = new CancellationTokenSource();

        await CreateManager().WarmUpAsync(source.Token);

        await Accessor.Received(1).WarmUpAsync(source.Token);
        await Accessor.DidNotReceiveWithAnyArgs().GetStoriesAsync(default!);
    }
}

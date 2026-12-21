namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Tests for the first load of a feed in the stories accessor.
/// </summary>
public class StoriesAccessorColdStartTests
{
    /// <summary>
    /// The first load gives the stories in feed order with ranks from 1.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task FirstLoadRanksTheStoriesInFeedOrder()
    {
        var snapshot = await AccessorHost.LoadAsync(FakeHttpMessageHandler.Feed("[30,10,20]"));

        Assert.Equal([30L, 10L, 20L], FakeHnData.Ids(snapshot.Stories));
        Assert.Equal([1, 2, 3], snapshot.Stories.Select(story => story.Rank));
    }

}

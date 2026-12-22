using NewsFeed.Common;
using NewsFeed.Accessors;
using NSubstitute;

namespace NewsFeed.Managers.Tests;

/// <summary>
/// Tests for the comments of the story manager.
/// </summary>
public class FeedManagerCommentsTests : FeedManagerTestBase
{
    /// <summary>
    /// A valid identifier calls the accessor with the number and the limit of 3.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ValidIdCallsRepositoryWithLimitOfThree()
    {
        var expected = new GetStoryCommentsResult
        {
            Comments = [new Comment
        {
            Id = "1",
            Author = "a",
            Time = DateTimeOffset.UnixEpoch,
            Text = "t",
        }]
        };
        using var source = new CancellationTokenSource();
        Accessor.GetCommentsAsync(Arg.Is<GetStoryCommentsCriteria>(criteria => criteria.StoryId == 123456789012 && criteria.Limit == 3 && criteria.Cancellation == source.Token))
            .Returns(expected);
        var manager = CreateManager();

        var result = await manager.GetCommentsAsync(new GetCommentsCriteria
        {
            StoryId = 123456789012,
            Cancellation = source.Token,
        });

        Assert.Same(expected.Comments, result.Comments);
    }

    /// <summary>
    /// An id that is not allowed throws before the accessor is called, and the error names the id.
    /// </summary>
    /// <param name="storyId">The story identifier.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(-1)]
    [InlineData(1_000_000_000_000)]
    public async Task IdThatIsNotAllowedThrowsBeforeTheAccessor(long storyId)
    {
        var manager = CreateManager();

        var error = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetCommentsAsync(new GetCommentsCriteria { StoryId = storyId }));

        Assert.Contains("id", error.Errors.Keys);
        await Accessor.DidNotReceive().GetCommentsAsync(Arg.Any<GetStoryCommentsCriteria>());
    }

    /// <summary>
    /// The error of an id that is not allowed says which ids are allowed.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task ErrorSaysWhichIdsAreAllowed()
    {
        var manager = CreateManager();

        var error = await Assert.ThrowsAsync<RequestNotValidException>(() => manager.GetCommentsAsync(new GetCommentsCriteria { StoryId = -1 }));

        Assert.Equal(["The id must be between 0 and 999999999999."], error.Errors["id"]);
    }

    /// <summary>
    /// The smallest and the largest id are allowed.
    /// </summary>
    /// <param name="storyId">The story identifier.</param>
    /// <returns>A task that ends when the test ends.</returns>
    [Theory]
    [InlineData(0)]
    [InlineData(999_999_999_999)]
    public async Task EdgeIdsReachTheAccessor(long storyId)
    {
        Accessor.GetCommentsAsync(Arg.Any<GetStoryCommentsCriteria>()).Returns(new GetStoryCommentsResult { Comments = [] });
        var manager = CreateManager();

        await manager.GetCommentsAsync(new GetCommentsCriteria { StoryId = storyId });

        await Accessor.Received(1).GetCommentsAsync(Arg.Any<GetStoryCommentsCriteria>());
    }
}

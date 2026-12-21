using System.Net;
using System.Text.Json;
using NewsFeed.Common;
using NewsFeed.Managers;
using NSubstitute;

namespace NewsFeed.Api.Tests;

/// <summary>
/// Tests for the routes of the stories controller with a fake manager.
/// </summary>
public sealed class StoriesEndpointTests : IDisposable
{
    private static readonly DateTimeOffset Time = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);
    private readonly TestApiFactory factory = new();

    /// <summary>
    /// Deletes the app.
    /// </summary>
    public void Dispose()
    {
        factory.Dispose();
    }

    /// <summary>
    /// GET /api/v1/stories answers 200 with the page in the body.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetStoriesReturnsThePage()
    {
        factory.Manager.GetStoriesAsync(Arg.Any<GetStoriesCriteria>()).Returns(new GetStoriesResult
        {
            Page = new StoriesPage
            {
                Stories =
                [
                    new Story
                    {
                        Id = "1",
                        Rank = 1,
                        Title = "Rust is great",
                        Url = null,
                        Author = "ann",
                        Time = Time,
                        Points = 0,
                        CommentCount = 0,
                        DiscussionUrl = "https://news.ycombinator.com/item?id=1",
                    },
                ],
                Total = 1,
                PageCount = 1,
                Page = 1,
                PageSize = 10,
                UpdatedAt = Time,
                IsStale = false,
            },
        });
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var root = body.RootElement;
        Assert.Equal("1", root.GetProperty("items").EnumerateArray().Single().GetProperty("id").GetString());
        Assert.Equal(1, root.GetProperty("total").GetInt32());
        Assert.Equal(1, root.GetProperty("page").GetInt32());
        Assert.Equal(10, root.GetProperty("pageSize").GetInt32());
        Assert.Equal(1, root.GetProperty("pageCount").GetInt32());
        Assert.Equal(Time, root.GetProperty("updatedAt").GetDateTimeOffset());
        Assert.False(root.GetProperty("isStale").GetBoolean());
    }

    /// <summary>
    /// GET /api/v1/stories/5/comments answers 200 with the comments in the items list.
    /// </summary>
    /// <returns>A task that ends when the test ends.</returns>
    [Fact]
    public async Task GetCommentsReturnsTheComments()
    {
        factory.Manager.GetCommentsAsync(Arg.Is<GetCommentsCriteria>(criteria => criteria.StoryId == 5)).Returns(new GetCommentsResult
        {
            Comments =
            [
                new Comment
                {
                    Id = "9",
                    Author = "bob",
                    Time = Time,
                    Text = "Nice",
                },
            ],
        });
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/api/v1/stories/5/comments");
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var item = body.RootElement.GetProperty("items").EnumerateArray().Single();
        Assert.Equal("9", item.GetProperty("id").GetString());
        Assert.Equal("Nice", item.GetProperty("text").GetString());
    }
}

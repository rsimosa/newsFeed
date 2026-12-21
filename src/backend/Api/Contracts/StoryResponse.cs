using NewsFeed.Common;

namespace NewsFeed.Api.Contracts;

/// <summary>
/// One story in a response.
/// </summary>
public sealed record StoryResponse
{
    /// <summary>
    /// The identifier of the story, for example 123.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// The position of the story in the feed snapshot, from 1.
    /// </summary>
    public required int Rank { get; init; }

    /// <summary>
    /// The story title.
    /// </summary>
    public required string Title { get; init; }

    /// <summary>
    /// The link of the story, or null when it has none.
    /// </summary>
    public string? Url { get; init; }

    /// <summary>
    /// The user name of the author.
    /// </summary>
    public required string Author { get; init; }

    /// <summary>
    /// The time when the story was posted.
    /// </summary>
    public required DateTimeOffset Time { get; init; }

    /// <summary>
    /// The points of the story.
    /// </summary>
    public required int Points { get; init; }

    /// <summary>
    /// The number of comments.
    /// </summary>
    public required int CommentCount { get; init; }

    /// <summary>
    /// The link of the discussion on the source.
    /// </summary>
    public required string DiscussionUrl { get; init; }

    /// <summary>
    /// The text of the story as plain text with at most 800 characters, or null when it has none.
    /// </summary>
    public string? Text { get; init; }

    /// <summary>
    /// True when the story gains points faster than most stories of its feed.
    /// </summary>
    public required bool IsTrending { get; init; }

    /// <summary>
    /// The type of the story: a story, a job, or a poll.
    /// </summary>
    public required StoryType Type { get; init; }

    /// <summary>
    /// The options of the poll, or null when the item is not a poll.
    /// </summary>
    public PollResponse? Poll { get; init; }
}

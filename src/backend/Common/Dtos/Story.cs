using System.ComponentModel;

namespace NewsFeed.Common;

/// <summary>
/// One story of a news source with only the fields that the app shows.
/// </summary>
[ImmutableObject(true)]
public sealed record Story
{
    /// <summary>
    /// The identifier of the story, for example 123, the number that Hacker News gives.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// The position of the story in the feed snapshot, from 1. The accessor sets it, and it is 0 before that.
    /// </summary>
    public int Rank { get; init; }

    /// <summary>
    /// The story title.
    /// </summary>
    public required string Title { get; init; }

    /// <summary>
    /// The link of the story, or null when it has no valid web link.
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
    /// The text of the story as plain text, or null when it has none.
    /// </summary>
    public string? Text { get; init; }

    /// <summary>
    /// The Hacker News type of the story.
    /// </summary>
    public StoryType Type { get; init; }

    /// <summary>
    /// The options of the poll, or null when the story is not a poll.
    /// </summary>
    public Poll? Poll { get; init; }

    /// <summary>
    /// True when the story gains points faster than most stories of its feed. The query engine sets it.
    /// </summary>
    public bool IsTrending { get; init; }
}

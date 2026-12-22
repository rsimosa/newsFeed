namespace NewsFeed.Common;

/// <summary>
/// The limits of a stories query.
/// </summary>
public static class StoriesLimits
{
    /// <summary>
    /// The page size that a client gets when it asks for none.
    /// </summary>
    public const int DefaultPageSize = 10;

    /// <summary>
    /// The largest page size that a client can ask for.
    /// </summary>
    public const int MaxPageSize = 50;

    /// <summary>
    /// The largest number of characters in the text of a story.
    /// </summary>
    public const int MaxTextLength = 800;

    /// <summary>
    /// The largest number of characters in the text of a comment.
    /// </summary>
    public const int MaxCommentLength = 600;

    /// <summary>
    /// The number of comments that the preview of a story shows.
    /// </summary>
    public const int CommentLimit = 3;

    /// <summary>
    /// The largest number of characters in a search text.
    /// </summary>
    public const int MaxSearchLength = 100;

    /// <summary>
    /// The largest page number that does not overflow the skip count.
    /// </summary>
    public const int MaxPage = int.MaxValue / MaxPageSize;

    /// <summary>
    /// The largest number of options that the app loads for a poll.
    /// </summary>
    public const int MaxPollOptions = 30;

    /// <summary>
    /// The largest number of characters in the text of a poll option.
    /// </summary>
    public const int MaxPollOptionLength = 300;

    /// <summary>
    /// The largest story identifier, 12 digits.
    /// </summary>
    public const double MaxStoryId = 999_999_999_999;

    /// <summary>
    /// The largest number of characters in the about text of an author.
    /// </summary>
    public const int MaxAboutLength = 2000;

    /// <summary>
    /// The largest number of characters in the id of an author.
    /// </summary>
    public const int MaxAuthorIdLength = 15;
}

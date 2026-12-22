using System.Globalization;
using System.Net;
using System.Text.RegularExpressions;
using NewsFeed.Common;

namespace NewsFeed.Accessors;

/// <summary>
/// Turns the items of Hacker News into our stories and comments. It drops what the app must not show, cuts the text to its limits, and changes HTML into plain text.
/// </summary>
internal static partial class Mapper
{
    private const string CommentType = "comment";
    private const string PollOptionType = "pollopt";

    /// <summary>
    /// Maps an item to a story.
    /// </summary>
    /// <param name="item">The item, or null.</param>
    /// <param name="options">The limits for the title and the link.</param>
    /// <returns>The story, or null when the item is not a story that the app shows.</returns>
    public static Story? MapStory(HnItemResponse? item, StoriesOptions options)
    {
        if (item is null || item.Deleted || item.Dead || string.IsNullOrWhiteSpace(item.Title))
        {
            return null;
        }

        var type = StoryType.Story;
        switch (item.Type)
        {
            case "story":
                break;
            case "job":
                type = StoryType.Job;
                break;
            case "poll":
                type = StoryType.Poll;
                break;
            default:
                return null;
        }

        var title = Cut(item.Title, options.MaxTitleLength);

        return new Story
        {
            Id = item.Id.ToString(CultureInfo.InvariantCulture),
            Title = title,
            Url = ValidUrl(item.Url, options.MaxUrlLength),
            Author = item.By ?? "",
            Time = DateTimeOffset.FromUnixTimeSeconds(item.Time),
            Points = item.Score,
            CommentCount = item.Descendants,
            DiscussionUrl = options.DiscussionUrlPrefix + item.Id,
            Text = FromHtml(item.Text, StoriesLimits.MaxTextLength),
            Type = type,
            Poll = MapPoll(item, type),
        };
    }

    /// <summary>
    /// Maps an item to an option of a poll.
    /// </summary>
    /// <param name="item">The item, or null.</param>
    /// <param name="pollId">The id of the poll that lists the item as a part.</param>
    /// <returns>The option, or null when the item is not a valid option of that poll with text.</returns>
    public static PollOption? MapPollOption(HnItemResponse? item, long pollId)
    {
        if (item is null || item.Deleted || item.Dead || item.Type != PollOptionType || item.Poll != pollId)
        {
            return null;
        }

        var text = FromHtml(item.Text, StoriesLimits.MaxPollOptionLength);
        if (text is null)
        {
            return null;
        }

        return new PollOption
        {
            Id = item.Id.ToString(CultureInfo.InvariantCulture),
            Text = text,
            Votes = item.Score,
        };
    }

    private static Poll? MapPoll(HnItemResponse item, StoryType type)
    {
        if (type != StoryType.Poll)
        {
            return null;
        }

        var parts = item.Parts ?? [];
        return new Poll
        {
            OptionIds = parts.Take(StoriesLimits.MaxPollOptions).ToArray(),
            OptionCount = parts.Length,
        };
    }

    /// <summary>
    /// Maps an item to a comment.
    /// </summary>
    /// <param name="item">The item, or null.</param>
    /// <returns>The comment, or null when the item is not a comment with text.</returns>
    public static Comment? MapComment(HnItemResponse? item)
    {
        if (item is null || item.Deleted || item.Dead || item.Type != CommentType)
        {
            return null;
        }

        var text = FromHtml(item.Text, StoriesLimits.MaxCommentLength);
        if (text is null)
        {
            return null;
        }

        return new Comment
        {
            Id = item.Id.ToString(CultureInfo.InvariantCulture),
            Author = item.By ?? "",
            Time = DateTimeOffset.FromUnixTimeSeconds(item.Time),
            Text = text,
        };
    }

    /// <summary>
    /// Maps a user to an author profile.
    /// </summary>
    /// <param name="user">The user, or null.</param>
    /// <param name="maxItems">The largest number of recent item numbers to keep.</param>
    /// <param name="fetchedAt">The time of the load.</param>
    /// <returns>The profile, or null when the user is null or has no id.</returns>
    public static AuthorProfile? MapAuthor(HnUserResponse? user, int maxItems, DateTimeOffset fetchedAt)
    {
        if (user is null || string.IsNullOrWhiteSpace(user.Id))
        {
            return null;
        }

        var submitted = user.Submitted ?? [];
        return new AuthorProfile
        {
            Id = user.Id,
            Created = DateTimeOffset.FromUnixTimeSeconds(user.Created),
            Karma = user.Karma,
            About = FromHtml(user.About, StoriesLimits.MaxAboutLength),
            SubmittedCount = submitted.Length,
            RecentIds = submitted.Take(maxItems).ToList(),
            FetchedAt = fetchedAt,
        };
    }

    private static string? ValidUrl(string? url, int maxLength)
    {
        if (url is null || url.Length > maxLength)
        {
            return null;
        }

        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri))
        {
            return null;
        }

        if (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
        {
            return url;
        }

        return null;
    }

    private static string? FromHtml(string? html, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(html))
        {
            return null;
        }

        var linked = AnchorPattern().Replace(html, ReplaceAnchor);
        var spaced = BlockTagPattern().Replace(linked, " ");
        var stripped = TagPattern().Replace(spaced, "");
        return Shorten(WebUtility.HtmlDecode(stripped), maxLength);
    }

    private static string? Shorten(string text, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return null;
        }

        return Cut(WhiteSpacePattern().Replace(text, " ").Trim(), maxLength);
    }

    private static string Cut(string text, int maxLength)
    {
        if (text.Length <= maxLength)
        {
            return text;
        }

        var length = maxLength;
        if (char.IsHighSurrogate(text[length - 1]))
        {
            length--;
        }

        return text[..length];
    }

    private static string ReplaceAnchor(Match match)
    {
        var href = match.Groups["href"].Value;
        var decoded = WebUtility.HtmlDecode(href);
        if (decoded.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || decoded.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
        {
            return " " + href + " ";
        }

        return match.Groups["label"].Value;
    }

    [GeneratedRegex("<a\\s[^>]*?href=\"(?<href>[^\"]*)\"[^>]*>(?<label>.*?)</a>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex AnchorPattern();

    [GeneratedRegex(@"</?(?:p|br|pre|li|ul|ol|blockquote|div)\b[^>]*>", RegexOptions.IgnoreCase)]
    private static partial Regex BlockTagPattern();

    [GeneratedRegex("<[^>]*>")]
    private static partial Regex TagPattern();

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhiteSpacePattern();
}

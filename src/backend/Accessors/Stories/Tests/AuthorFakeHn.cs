using System.Net;
using System.Text.Json;

namespace NewsFeed.Accessors.Tests;

/// <summary>
/// Builders for the fake Hacker News answers of the author tests.
/// </summary>
internal static class AuthorFakeHn
{
    private static readonly long RecentTime = DateTimeOffset.UtcNow.AddHours(-5).ToUnixTimeSeconds();

    /// <summary>
    /// Builds the JSON body of a user.
    /// </summary>
    /// <param name="id">The user name.</param>
    /// <param name="submitted">The item numbers of the user.</param>
    /// <param name="about">The about text as HTML, or null for none.</param>
    /// <returns>The JSON body.</returns>
    public static string UserJson(string id, IEnumerable<long> submitted, string? about = null)
    {
        return JsonSerializer.Serialize(new { id, created = 1160418092, karma = 42, submitted, about });
    }

    /// <summary>
    /// Builds the JSON body of a story with the title "Story" and its number, and with 20 points for each number.
    /// </summary>
    /// <param name="id">The item number.</param>
    /// <returns>The JSON body.</returns>
    public static string StoryJson(long id)
    {
        return JsonSerializer.Serialize(new { id, type = "story", by = "pg", time = RecentTime, title = $"Story {id}", score = id * 20, descendants = 0 });
    }

    /// <summary>
    /// Builds the JSON body of a comment.
    /// </summary>
    /// <param name="id">The item number.</param>
    /// <returns>The JSON body.</returns>
    public static string CommentJson(long id)
    {
        return JsonSerializer.Serialize(new { id, type = "comment", by = "pg", time = RecentTime, text = "A comment" });
    }

    /// <summary>
    /// Tells whether a request is for one user.
    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>True for a user request.</returns>
    public static bool IsUser(HttpRequestMessage request)
    {
        return request.RequestUri!.AbsolutePath.Contains("/user/", StringComparison.Ordinal);
    }

    /// <summary>
    /// Gets the user name of a user request.
    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>The user name.</returns>
    public static string UserName(HttpRequestMessage request)
    {
        return Uri.UnescapeDataString(request.RequestUri!.Segments[^1]).Replace(".json", "");
    }

    /// <summary>
    /// Counts the user requests of a handler.
    /// </summary>
    /// <param name="handler">The handler.</param>
    /// <returns>The number of user requests.</returns>
    public static int UserRequests(this FakeHttpMessageHandler handler)
    {
        return handler.Count(IsUser);
    }

    /// <summary>
    /// Builds a handler that answers users, items, and updates.json.
    /// </summary>
    /// <param name="user">The function that builds the JSON body of a user from the user name.</param>
    /// <param name="item">The function that builds the JSON body of an item from its number.</param>
    /// <param name="updates">The function that builds the answer to updates.json, or null for no updates.</param>
    /// <param name="down">The function that tells whether Hacker News is down, or null for always up.</param>
    /// <returns>The handler.</returns>
    public static FakeHttpMessageHandler Create(Func<string, string> user, Func<long, string> item, Func<string>? updates = null, Func<bool>? down = null)
    {
        return new FakeHttpMessageHandler((request, _) => Task.FromResult(Answer(request, user, item, updates, down)));
    }

    /// <summary>
    /// Builds a handler that never answers, so that a test can cancel the wait of the caller.
    /// </summary>
    /// <returns>The handler.</returns>
    public static FakeHttpMessageHandler Hanging()
    {
        var never = new TaskCompletionSource<HttpResponseMessage>();
        return new FakeHttpMessageHandler((_, token) => never.Task.WaitAsync(token));
    }

    private static HttpResponseMessage Answer(HttpRequestMessage request, Func<string, string> user, Func<long, string> item, Func<string>? updates, Func<bool>? down)
    {
        if (down is not null && down())
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.InternalServerError);
        }

        if (FakeHttpMessageHandler.IsUpdates(request))
        {
            if (updates is null)
            {
                return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates);
            }

            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, updates());
        }

        if (IsUser(request))
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, user(UserName(request)));
        }

        if (FakeHttpMessageHandler.IsItem(request))
        {
            return FakeHttpMessageHandler.Reply(HttpStatusCode.OK, item(FakeHttpMessageHandler.ItemId(request)));
        }

        return FakeHttpMessageHandler.Reply(HttpStatusCode.NotFound);
    }
}

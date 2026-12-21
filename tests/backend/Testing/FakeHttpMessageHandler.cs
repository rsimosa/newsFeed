namespace NewsFeed.Testing;

/// <summary>
/// A message handler that answers through a function and records every call.
/// </summary>
/// <param name="respond">The function that builds the answer for a request.</param>
public sealed class FakeHttpMessageHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> respond) : HttpMessageHandler
{
    private int calls;

    /// <summary>
    /// The requests that the handler received.
    /// </summary>
    public List<HttpRequestMessage> Requests { get; } = [];

    /// <summary>
    /// The number of calls that the handler received.
    /// </summary>
    public int Calls => calls;

    /// <summary>
    /// Creates a handler that returns the same JSON body with status 200 for every call.
    /// </summary>
    /// <param name="body">The JSON body.</param>
    /// <returns>The handler.</returns>
    public static FakeHttpMessageHandler Json(string body)
    {
        return new FakeHttpMessageHandler((_, _) => Task.FromResult(Reply(System.Net.HttpStatusCode.OK, body)));
    }

    /// <summary>
    /// Creates a handler that answers a story list and the items of the stories.
    /// </summary>
    /// <param name="listBody">The JSON body of the story list.</param>
    /// <param name="itemBody">The function that builds the JSON body of an item from its number, or null for a normal story.</param>
    /// <param name="updatesBody">The function that builds the answer to updates.json, or null for no updates.</param>
    /// <returns>The handler.</returns>
    public static FakeHttpMessageHandler Feed(string listBody, Func<long, string>? itemBody = null, Func<HttpResponseMessage>? updatesBody = null)
    {
        return new FakeHttpMessageHandler((request, _) =>
        {
            if (IsUpdates(request))
            {
                if (updatesBody is null)
                {
                    return Task.FromResult(Reply(System.Net.HttpStatusCode.OK, NoUpdates));
                }

                return Task.FromResult(updatesBody());
            }

            if (!IsItem(request))
            {
                return Task.FromResult(Reply(System.Net.HttpStatusCode.OK, listBody));
            }

            var id = ItemId(request);
            var body = ItemJson(id);
            if (itemBody is not null)
            {
                body = itemBody(id);
            }

            return Task.FromResult(Reply(System.Net.HttpStatusCode.OK, body));
        });
    }

    /// <summary>
    /// The body of updates.json when no item changed.
    /// </summary>
    public const string NoUpdates = """{"items":[],"profiles":[]}""";

    /// <summary>
    /// Tells whether a request is for updates.json.
    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>True for an updates request.</returns>
    public static bool IsUpdates(HttpRequestMessage request)
    {
        return request.RequestUri!.AbsolutePath.EndsWith("/updates.json", StringComparison.Ordinal);
    }

    /// <summary>
    /// Tells whether a request is for one item.
    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>True for an item request.</returns>
    public static bool IsItem(HttpRequestMessage request)
    {
        return request.RequestUri!.AbsolutePath.Contains("/item/", StringComparison.Ordinal);
    }

    /// <summary>
    /// Gets the item number of an item request.
    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>The item number.</returns>
    public static long ItemId(HttpRequestMessage request)
    {
        return long.Parse(request.RequestUri!.Segments[^1].Replace(".json", ""), System.Globalization.CultureInfo.InvariantCulture);
    }

    /// <summary>
    /// Builds the JSON body of a normal story.
    /// </summary>
    /// <param name="id">The item number.</param>
    /// <param name="title">The title.</param>
    /// <returns>The JSON body.</returns>
    public static string ItemJson(long id, string title = "Title")
    {
        return $$"""{"id":{{id}},"type":"story","by":"ann","time":1700000000,"title":"{{title}}"}""";
    }

    /// <summary>
    /// Builds an answer with a status code and a text body.
    /// </summary>
    /// <param name="status">The status code.</param>
    /// <param name="body">The body text.</param>
    /// <returns>The answer.</returns>
    public static HttpResponseMessage Reply(System.Net.HttpStatusCode status, string body = "")
    {
        return new HttpResponseMessage(status) { Content = new StringContent(body) };
    }

    /// <inheritdoc />
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref calls);
        lock (Requests)
        {
            Requests.Add(request);
        }

        return respond(request, cancellationToken);
    }

    /// <summary>
    /// Counts the requests of a handler that match a test.
    /// </summary>
    /// <param name="match">The test.</param>
    /// <returns>The number of matching requests.</returns>
    public int Count(Func<HttpRequestMessage, bool> match)
    {
        lock (Requests)
        {
            return Requests.Count(match);
        }
    }

    /// <summary>
    /// Counts the requests for story lists.
    /// </summary>
    /// <returns>The number of list requests.</returns>
    public int ListRequests()
    {
        return Count(request => !FakeHttpMessageHandler.IsItem(request) && !FakeHttpMessageHandler.IsUpdates(request));
    }

    /// <summary>
    /// Counts the requests for updates.json.
    /// </summary>
    /// <returns>The number of updates requests.</returns>
    public int UpdatesRequests()
    {
        return Count(FakeHttpMessageHandler.IsUpdates);
    }

    /// <summary>
    /// Gets the item numbers of the item requests, in request order.
    /// </summary>
    /// <returns>The item numbers.</returns>
    public IReadOnlyList<long> ItemRequests()
    {
        lock (Requests)
        {
            return Requests.Where(FakeHttpMessageHandler.IsItem).Select(FakeHttpMessageHandler.ItemId).ToList();
        }
    }

    /// <summary>
    /// Builds a handler that holds every list request until the test releases it. Items and updates answer at once.
    /// </summary>
    /// <param name="listBody">The JSON body of the story list.</param>
    /// <param name="arrived">A task that ends when the first list request arrives.</param>
    /// <param name="release">The source that releases the held requests.</param>
    /// <returns>The handler.</returns>
    public static FakeHttpMessageHandler HoldList(string listBody, out Task arrived, out TaskCompletionSource release)
    {
        var arrival = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        arrived = arrival.Task;
        release = gate;
        return new FakeHttpMessageHandler(async (request, token) =>
        {
            if (FakeHttpMessageHandler.IsUpdates(request))
            {
                return FakeHttpMessageHandler.Reply(System.Net.HttpStatusCode.OK, FakeHttpMessageHandler.NoUpdates);
            }

            if (FakeHttpMessageHandler.IsItem(request))
            {
                return FakeHttpMessageHandler.Reply(System.Net.HttpStatusCode.OK, FakeHttpMessageHandler.ItemJson(FakeHttpMessageHandler.ItemId(request)));
            }

            arrival.TrySetResult();
            await gate.Task.WaitAsync(token);
            return FakeHttpMessageHandler.Reply(System.Net.HttpStatusCode.OK, listBody);
        });
    }
}

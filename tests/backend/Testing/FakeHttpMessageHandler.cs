namespace NewsFeed.Testing;

/// <summary>
/// A message handler that answers through a function and records every request.
/// </summary>
/// <param name="respond">The function that builds the answer for a request.</param>
public sealed class FakeHttpMessageHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> respond) : HttpMessageHandler
{
    /// <summary>
    /// The requests that the handler received.
    /// </summary>
    public List<HttpRequestMessage> Requests { get; } = [];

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
        lock (Requests)
        {
            Requests.Add(request);
        }

        return respond(request, cancellationToken);
    }
}

namespace NewsFeed.Api.Tests;

/// <summary>
/// A message handler that answers through a function, so a test plays the part of Cloudflare Turnstile.
/// </summary>
/// <param name="respond">The function that builds the answer for a request and its body.</param>
internal sealed class StubHandler(Func<HttpRequestMessage, string, HttpResponseMessage> respond) : HttpMessageHandler
{
    /// <summary>
    /// The requests that the handler received.
    /// </summary>
    public List<HttpRequestMessage> Requests { get; } = [];

    /// <summary>
    /// The bodies of the requests, in the same order.
    /// </summary>
    public List<string> Bodies { get; } = [];

    /// <summary>
    /// Creates a handler that answers with a status code and a JSON body.
    /// </summary>
    /// <param name="status">The status code.</param>
    /// <param name="json">The JSON body.</param>
    /// <returns>The handler.</returns>
    public static StubHandler Reply(System.Net.HttpStatusCode status, string json)
    {
        return new StubHandler((_, _) => new HttpResponseMessage(status)
        {
            Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
        });
    }

    /// <summary>
    /// Creates a handler that answers like Cloudflare does for a token that passes or fails.
    /// </summary>
    /// <param name="success">True for a token that passes.</param>
    /// <returns>The handler.</returns>
    public static StubHandler Verdict(bool success)
    {
        if (success)
        {
            return Reply(System.Net.HttpStatusCode.OK, "{\"success\":true,\"error-codes\":[]}");
        }

        return Reply(System.Net.HttpStatusCode.OK, "{\"success\":false,\"error-codes\":[\"timeout-or-duplicate\"]}");
    }

    /// <inheritdoc />
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Requests.Add(request);
        Bodies.Add(await request.Content!.ReadAsStringAsync(cancellationToken));
        return respond(request, Bodies[^1]);
    }
}

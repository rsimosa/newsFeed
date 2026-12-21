using System.Net.Http.Json;
using System.Text.Json;
using NewsFeed.Common;

namespace NewsFeed.Utilities;

/// <summary>
/// Sends JSON requests through a typed <see cref="HttpClient"/> with a resilience pipeline.
/// </summary>
/// <param name="httpClient">The typed client.</param>
/// <param name="log">The log.</param>
/// <param name="bodyTimeout">The longest time to read one body after its headers arrive.</param>
public sealed class JsonHttpClient(HttpClient httpClient, ILog<JsonHttpClient> log, TimeSpan bodyTimeout) : IHttpClient
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    /// <inheritdoc />
    public async Task<T?> GetAsync<T>(HttpGetRequest request)
    {
        using var response = await httpClient.GetAsync(request.Path, HttpCompletionOption.ResponseHeadersRead, request.Cancellation);
        return await ReadAsync<T>(response, request.MaxBytes, request.Cancellation);
    }

    /// <inheritdoc />
    public async Task<T?> PostAsync<T>(HttpPostRequest request)
    {
        using var content = JsonContent.Create(request.Body, options: JsonOptions);
        using var message = new HttpRequestMessage(HttpMethod.Post, request.Path) { Content = content };
        using var response = await httpClient.SendAsync(message, HttpCompletionOption.ResponseHeadersRead, request.Cancellation);
        return await ReadAsync<T>(response, request.MaxBytes, request.Cancellation);
    }

    private async Task<T?> ReadAsync<T>(HttpResponseMessage response, int maxBytes, CancellationToken cancellationToken)
    {
        EnsureSuccess(response);
        return await ReadJsonAsync<T>(response, maxBytes, JsonOptions, cancellationToken);
    }

    private void EnsureSuccess(HttpResponseMessage response)
    {
        if (!response.IsSuccessStatusCode)
        {
            log.Warning("The web service answered with status code {StatusCode}.", (int)response.StatusCode);
            response.EnsureSuccessStatusCode();
        }
    }

    /// <summary>
    /// Reads the body and parses it.
    /// </summary>
    /// <typeparam name="T">The type of the JSON value.</typeparam>
    /// <param name="response">The answer.</param>
    /// <param name="limit">The largest body in bytes.</param>
    /// <param name="options">The JSON options.</param>
    /// <param name="cancellationToken">A token that cancels the read.</param>
    /// <returns>The value, or null when the body is the JSON value null.</returns>
    /// <exception cref="NewsFeedException">The body is too large or is not valid JSON.</exception>
    private async Task<T?> ReadJsonAsync<T>(HttpResponseMessage response, int limit, JsonSerializerOptions options, CancellationToken cancellationToken)
    {
        using var bodyLimit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        bodyLimit.CancelAfter(bodyTimeout);
        try
        {
            await response.Content.LoadIntoBufferAsync(limit, bodyLimit.Token);
        }
        catch (HttpRequestException exception) when (exception.InnerException is null)
        {
            throw new NewsFeedException($"The answer is larger than {limit} bytes.", exception);
        }
        catch (HttpRequestException exception)
        {
            log.Warning(exception, "The answer body could not be read.");
            throw new NewsFeedException("The answer could not be read.", exception);
        }
        catch (OperationCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning("The answer body did not arrive within {Seconds} seconds.", bodyTimeout.TotalSeconds);
            throw new NewsFeedException("The answer did not arrive in time.", exception);
        }

        var body = await response.Content.ReadAsByteArrayAsync(cancellationToken);
        try
        {
            return JsonSerializer.Deserialize<T>(body, options);
        }
        catch (JsonException exception)
        {
            throw new NewsFeedException("The answer is not valid JSON.", exception);
        }
    }
}

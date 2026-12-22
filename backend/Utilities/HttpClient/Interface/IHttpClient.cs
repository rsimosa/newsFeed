using NewsFeed.Common;

namespace NewsFeed.Utilities;

/// <summary>
/// Sends requests to a web service and parses the JSON answer. Every client of a web service uses it.
/// </summary>
public interface IHttpClient
{
    /// <summary>
    /// Reads the JSON resource at a path and parses it.
    /// </summary>
    /// <typeparam name="T">The type of the JSON value.</typeparam>
    /// <param name="request">The path, the largest body, and the token that cancels the request.</param>
    /// <returns>The value, or null when the body is the JSON value null.</returns>
    /// <exception cref="NewsFeedException">The body is larger than the limit or is not valid JSON.</exception>
    /// <exception cref="HttpRequestException">The service did not answer with a success status code.</exception>
    Task<T?> GetAsync<T>(HttpGetRequest request);

    /// <summary>
    /// Sends a JSON body to a path and parses the JSON answer.
    /// </summary>
    /// <typeparam name="T">The type of the JSON value in the answer.</typeparam>
    /// <param name="request">The path, the body, the largest answer body, and the token that cancels the request.</param>
    /// <returns>The value, or null when the body is the JSON value null.</returns>
    /// <exception cref="NewsFeedException">The answer body is larger than the limit or is not valid JSON.</exception>
    /// <exception cref="HttpRequestException">The service did not answer with a success status code.</exception>
    Task<T?> PostAsync<T>(HttpPostRequest request);
}

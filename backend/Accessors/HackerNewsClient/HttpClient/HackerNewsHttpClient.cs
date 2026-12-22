using Microsoft.Extensions.DependencyInjection;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors;

/// <summary>
/// Reads the lists, the items, the users, and the updates of the Hacker News API.
/// </summary>
/// <param name="http">The client that sends the requests to Hacker News.</param>
public sealed class HackerNewsHttpClient([FromKeyedServices(HackerNewsHttpClient.ClientName)] IHttpClient http)
{
    /// <summary>
    /// The key of the HTTP client of Hacker News.
    /// </summary>
    public const string ClientName = "HackerNews";

    private const string UpdatesPath = "updates.json";

    /// <summary>
    /// Reads the ids of one story list.
    /// </summary>
    /// <param name="listPath">The path of the list, for example topstories.json.</param>
    /// <param name="maxBytes">The largest answer in bytes.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The ids, or null when the answer is the JSON value null.</returns>
    public Task<long[]?> GetIdsAsync(string listPath, int maxBytes, CancellationToken cancellationToken)
    {
        return http.GetAsync<long[]>(new HttpGetRequest
        {
            Path = listPath,
            MaxBytes = maxBytes,
            Cancellation = cancellationToken,
        });
    }

    /// <summary>
    /// Reads the ids of the items that changed lately.
    /// </summary>
    /// <param name="maxBytes">The largest answer in bytes.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The updates, or null when the answer is the JSON value null.</returns>
    public Task<HnUpdatesResponse?> GetUpdatesAsync(int maxBytes, CancellationToken cancellationToken)
    {
        return http.GetAsync<HnUpdatesResponse>(new HttpGetRequest
        {
            Path = UpdatesPath,
            MaxBytes = maxBytes,
            Cancellation = cancellationToken,
        });
    }

    /// <summary>
    /// Reads one item.
    /// </summary>
    /// <param name="id">The id of the item.</param>
    /// <param name="maxBytes">The largest answer in bytes.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The item, or null when the answer is the JSON value null.</returns>
    public Task<HnItemResponse?> GetItemAsync(long id, int maxBytes, CancellationToken cancellationToken)
    {
        return http.GetAsync<HnItemResponse>(new HttpGetRequest { Path = $"item/{id}.json", MaxBytes = maxBytes, Cancellation = cancellationToken });
    }

    /// <summary>
    /// Reads one user.
    /// </summary>
    /// <param name="id">The user name. The method escapes it for the path.</param>
    /// <param name="maxBytes">The largest answer in bytes.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The user, or null when the answer is the JSON value null.</returns>
    public Task<HnUserResponse?> GetUserAsync(string id, int maxBytes, CancellationToken cancellationToken)
    {
        return http.GetAsync<HnUserResponse>(new HttpGetRequest
        {
            Path = $"user/{Uri.EscapeDataString(id)}.json",
            MaxBytes = maxBytes,
            Cancellation = cancellationToken,
        });
    }
}

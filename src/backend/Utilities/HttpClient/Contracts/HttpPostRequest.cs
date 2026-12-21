using NewsFeed.Common;

namespace NewsFeed.Utilities;

/// <summary>
/// The input of a send of a JSON body.
/// </summary>
public sealed record HttpPostRequest : RequestBase
{
    /// <summary>
    /// The path, relative to the base address of the service.
    /// </summary>
    public required string Path { get; init; }

    /// <summary>
    /// The value to send as JSON.
    /// </summary>
    public required object Body { get; init; }

    /// <summary>
    /// The largest answer body in bytes.
    /// </summary>
    public required int MaxBytes { get; init; }
}

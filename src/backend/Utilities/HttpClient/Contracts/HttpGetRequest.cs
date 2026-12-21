using NewsFeed.Common;

namespace NewsFeed.Utilities;

/// <summary>
/// The input of a read of a JSON resource.
/// </summary>
public sealed record HttpGetRequest : RequestBase
{
    /// <summary>
    /// The path, relative to the base address of the service.
    /// </summary>
    public required string Path { get; init; }

    /// <summary>
    /// The largest body in bytes.
    /// </summary>
    public required int MaxBytes { get; init; }
}

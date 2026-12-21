namespace NewsFeed.Common;

/// <summary>
/// The error that a manager throws when a request has a value that is not allowed. Each entry names a field and says why its value is not allowed.
/// </summary>
/// <param name="errors">The messages for each field.</param>
public sealed class RequestNotValidException(IReadOnlyDictionary<string, string[]> errors) : Exception("The request is not valid.")
{
    /// <summary>
    /// Gets the messages for each field.
    /// </summary>
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}

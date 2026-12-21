namespace NewsFeed.Common;

/// <summary>
/// The error that a layer throws when a service that the app needs did not give a usable answer. The message says which one.
/// </summary>
/// <param name="message">The message that describes the error.</param>
/// <param name="innerException">The exception that caused this one, or null.</param>
public sealed class NewsFeedException(string message, Exception? innerException = null) : Exception(message, innerException)
{
}

namespace NewsFeed.Utilities;

/// <summary>
/// Writes log messages for one class. Every layer logs through it, so the rules of logging live in one place.
/// </summary>
/// <typeparam name="T">The class that logs. Its name is the category of the messages.</typeparam>
public interface ILog<T>
{
    /// <summary>
    /// Logs a normal event, for example a cache hit or a finished load.
    /// </summary>
    /// <param name="messageTemplate">A message template with named holes, for example "Feed {Feed} loaded". Never an interpolated string.</param>
    /// <param name="values">The values for the holes, in order.</param>
    void Information(string messageTemplate, params object?[] values);

    /// <summary>
    /// Logs a problem that the code handled, for example a retry or a stale answer.
    /// </summary>
    /// <param name="messageTemplate">A message template with named holes. Never an interpolated string.</param>
    /// <param name="values">The values for the holes, in order.</param>
    void Warning(string messageTemplate, params object?[] values);

    /// <summary>
    /// Logs a problem that the code handled, with the exception that caused it.
    /// </summary>
    /// <param name="exception">The exception. It goes to the log as an exception, not as text in the message.</param>
    /// <param name="messageTemplate">A message template with named holes. Never an interpolated string.</param>
    /// <param name="values">The values for the holes, in order.</param>
    void Warning(Exception exception, string messageTemplate, params object?[] values);

    /// <summary>
    /// Logs a failure that the code did not expect, with the exception that caused it.
    /// </summary>
    /// <param name="exception">The exception. It goes to the log as an exception, not as text in the message.</param>
    /// <param name="messageTemplate">A message template with named holes. Never an interpolated string.</param>
    /// <param name="values">The values for the holes, in order.</param>
    void Failure(Exception exception, string messageTemplate, params object?[] values);
}

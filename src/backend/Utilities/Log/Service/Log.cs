using System.Diagnostics.CodeAnalysis;
using Microsoft.Extensions.Logging;

namespace NewsFeed.Utilities;

/// <summary>
/// Writes log messages through <see cref="ILogger{TCategoryName}"/>. The template stays a messageTemplate, so the values stay named fields in the log.
/// </summary>
/// <typeparam name="T">The class that logs.</typeparam>
/// <param name="logger">The logger of the class.</param>
[SuppressMessage("Performance", "CA1848:Use the LoggerMessage delegates", Justification = "This class is the one place that wraps the log call. The volume is low.")]
[SuppressMessage("Usage", "CA2254:Template should be a static expression", Justification = "The template comes from the caller. ILog documents that it must be a constant.")]
public sealed class Log<T>(ILogger<T> logger) : ILog<T>
{
    /// <inheritdoc />
    public void Information(string messageTemplate, params object?[] values)
    {
        logger.Log(LogLevel.Information, messageTemplate, values);
    }

    /// <inheritdoc />
    public void Warning(string messageTemplate, params object?[] values)
    {
        logger.Log(LogLevel.Warning, messageTemplate, values);
    }

    /// <inheritdoc />
    public void Warning(Exception exception, string messageTemplate, params object?[] values)
    {
        logger.Log(LogLevel.Warning, exception, messageTemplate, values);
    }

    /// <inheritdoc />
    public void Failure(Exception exception, string messageTemplate, params object?[] values)
    {
        logger.Log(LogLevel.Error, exception, messageTemplate, values);
    }
}

using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;

namespace NewsFeed.Testing;

/// <summary>
/// Keeps every formatted log message so that a test can read them.
/// </summary>
public sealed class ListLoggerProvider : ILoggerProvider
{
    /// <summary>
    /// The messages that the client logged.
    /// </summary>
    public ConcurrentQueue<string> Messages { get; } = new();

    /// <inheritdoc />
    public ILogger CreateLogger(string categoryName)
    {
        return new ListLogger(Messages);
    }

    /// <inheritdoc />
    public void Dispose()
    {
    }

    private sealed class ListLogger(ConcurrentQueue<string> messages) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull
        {
            return null;
        }

        public bool IsEnabled(LogLevel logLevel)
        {
            return true;
        }

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            messages.Enqueue($"{logLevel}: {formatter(state, exception)}");
        }
    }
}

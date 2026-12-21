using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace NewsFeed.Utilities.Tests;

/// <summary>
/// Tests for the log utility.
/// </summary>
public class LogTests
{
    /// <summary>
    /// The template stays a template, so the values are named fields and the message is formatted.
    /// </summary>
    [Fact]
    public void TemplateKeepsNamedValues()
    {
        var logger = new CaptureLogger();

        new Log<LogTests>(logger).Information("Feed {Feed} loaded in {DurationMs} ms.", "Top", 42);

        var entry = Assert.Single(logger.Entries);
        Assert.Equal(LogLevel.Information, entry.Level);
        Assert.Equal("Feed Top loaded in 42 ms.", entry.Message);
        Assert.Contains(new KeyValuePair<string, object?>("Feed", "Top"), entry.Fields);
        Assert.Contains(new KeyValuePair<string, object?>("DurationMs", 42), entry.Fields);
    }

    /// <summary>
    /// A warning with an exception carries it as an exception, and uses the right level.
    /// </summary>
    [Fact]
    public void WarningCarriesTheException()
    {
        var logger = new CaptureLogger();
        var log = new Log<LogTests>(logger);
        var problem = new InvalidOperationException("down");

        log.Warning(problem, "Story {Id} failed.", 7L);
        log.Warning("Retry {Attempt}.", 2);

        Assert.Equal([LogLevel.Warning, LogLevel.Warning], logger.Entries.Select(entry => entry.Level));
        Assert.Same(problem, logger.Entries[0].Exception);
        Assert.Null(logger.Entries[1].Exception);
    }

    /// <summary>
    /// A failure carries the exception and uses the Error level.
    /// </summary>
    [Fact]
    public void FailureCarriesTheException()
    {
        var logger = new CaptureLogger();
        var problem = new InvalidOperationException("down");

        new Log<LogTests>(logger).Failure(problem, "Request {Id} failed.", 7L);

        var entry = Assert.Single(logger.Entries);
        Assert.Equal(LogLevel.Error, entry.Level);
        Assert.Same(problem, entry.Exception);
    }

    /// <summary>
    /// The registration gives a log for each class.
    /// </summary>
    [Fact]
    public void RegistrationResolvesALogForAnyClass()
    {
        var services = new ServiceCollection();
        services.AddSingleton<ILogger<LogTests>>(new CaptureLogger());
        services.AddUtilities(new ConfigurationBuilder().Build());
        using var provider = services.BuildServiceProvider();

        var log = provider.GetRequiredService<ILog<LogTests>>();

        Assert.IsType<Log<LogTests>>(log);
    }

    private sealed class CaptureLogger : ILogger<LogTests>
    {
        public List<(LogLevel Level, string Message, Exception? Exception, IReadOnlyList<KeyValuePair<string, object?>> Fields)> Entries { get; } = [];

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
            var fields = state as IReadOnlyList<KeyValuePair<string, object?>> ?? [];
            Entries.Add((logLevel, formatter(state, exception), exception, fields));
        }
    }
}

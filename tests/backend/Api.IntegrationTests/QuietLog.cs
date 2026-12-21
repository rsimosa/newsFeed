using System.Runtime.CompilerServices;

namespace NewsFeed.Api.IntegrationTests;

/// <summary>
/// Keeps the log of the test hosts at warnings and errors.
/// </summary>
internal static class QuietLog
{
    /// <summary>
    /// Sets the default log level before any test host starts.
    /// </summary>
    [ModuleInitializer]
    internal static void Init()
    {
        Environment.SetEnvironmentVariable("Logging__LogLevel__Default", "Warning");
    }
}

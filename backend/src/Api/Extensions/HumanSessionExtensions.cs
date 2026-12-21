using NewsFeed.Api.Middleware;

namespace NewsFeed.Api;

/// <summary>
/// Starts the session endpoint.
/// </summary>
public static class HumanSessionExtensions
{
    /// <summary>
    /// Adds <see cref="HumanSessionMiddleware"/> to the pipeline.
    /// </summary>
    /// <param name="app">The app.</param>
    /// <returns>The app.</returns>
    public static WebApplication UseHumanSession(this WebApplication app)
    {
        app.UseMiddleware<HumanSessionMiddleware>();
        return app;
    }
}

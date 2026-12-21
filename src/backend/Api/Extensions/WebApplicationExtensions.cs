namespace NewsFeed.Api;

/// <summary>
/// Adds the middleware and the endpoints of the API to the app.
/// </summary>
public static class WebApplicationExtensions
{
    /// <summary>
    /// Adds the response compression and the exception handler.
    /// </summary>
    /// <param name="app">The app.</param>
    /// <returns>The app.</returns>
    public static WebApplication UseApi(this WebApplication app)
    {
        app.UseResponseCompression();
        app.UseExceptionHandler();
        return app;
    }

    /// <summary>
    /// Maps the OpenAPI document and the controllers. An unknown path under /api or /openapi answers 404.
    /// </summary>
    /// <param name="app">The app.</param>
    /// <returns>The app.</returns>
    public static WebApplication MapApi(this WebApplication app)
    {
        app.MapOpenApi();
        app.MapControllers();
        app.MapFallback("/api/{**path}", () => Results.NotFound());
        app.MapFallback("/openapi/{**path}", () => Results.NotFound());
        return app;
    }

    /// <summary>
    /// Serves the built SPA: the static files, the health check, and the fallback to index.html.
    /// </summary>
    /// <param name="app">The app.</param>
    /// <returns>The app.</returns>
    public static WebApplication MapStaticSite(this WebApplication app)
    {
        app.UseStaticFiles(new StaticFileOptions { OnPrepareResponse = StaticAssetCache.Apply });
        app.MapGet("/health", () => "ok");
        app.MapFallbackToFile("index.html", new StaticFileOptions { OnPrepareResponse = StaticAssetCache.Apply });
        return app;
    }
}

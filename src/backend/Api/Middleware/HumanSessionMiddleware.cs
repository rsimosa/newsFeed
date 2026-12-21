using NewsFeed.Api.Contracts;

namespace NewsFeed.Api.Middleware;

/// <summary>
/// Answers the session endpoint. It tells the browser that no human check is required. It passes every other request to the next step.
/// </summary>
/// <param name="next">The next step of the pipeline.</param>
public sealed class HumanSessionMiddleware(RequestDelegate next)
{
    private const string SessionPath = "/api/v1/session";

    /// <summary>
    /// Handles one request.
    /// </summary>
    /// <param name="httpContext">The request context.</param>
    /// <returns>A task that ends when the request is handled.</returns>
    public async Task InvokeAsync(HttpContext httpContext)
    {
        var isSessionPath = string.Equals(httpContext.Request.Path.Value?.TrimEnd('/'), SessionPath, StringComparison.OrdinalIgnoreCase);
        if (!isSessionPath || !HttpMethods.IsGet(httpContext.Request.Method))
        {
            await next(httpContext);
            return;
        }

        httpContext.Response.Headers.CacheControl = "no-store";
        await httpContext.Response.WriteAsJsonAsync(new SessionResponse
        {
            Required = false,
            SiteKey = string.Empty,
            ScriptUrl = string.Empty,
            Active = true,
        });
    }
}

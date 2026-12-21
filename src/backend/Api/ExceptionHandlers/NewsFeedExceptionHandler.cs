using NewsFeed.Common;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using NewsFeed.Utilities;

namespace NewsFeed.Api;

/// <summary>
/// Turns a <see cref="NewsFeedException"/> into a 503 problem answer with a Retry-After header.
/// </summary>
public sealed class NewsFeedExceptionHandler(ILog<NewsFeedExceptionHandler> log) : IExceptionHandler
{
    private const string RetryAfterSeconds = "5";

    /// <inheritdoc />
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not NewsFeedException)
        {
            return false;
        }

        log.Warning(exception, "A service is not available.");
        httpContext.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        httpContext.Response.Headers.RetryAfter = RetryAfterSeconds;
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status503ServiceUnavailable,
            Title = "A service is not available.",
            Detail = exception.Message + " Try again after the time in the Retry-After header.",
        };
        await httpContext.Response.WriteAsJsonAsync(problem, options: null, contentType: "application/problem+json", cancellationToken);
        return true;
    }
}

using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using NewsFeed.Utilities;

namespace NewsFeed.Api;

/// <summary>
/// Turns any other exception into a 500 problem answer without the message or the stack trace.
/// </summary>
public sealed class UnhandledExceptionHandler(ILog<UnhandledExceptionHandler> log) : IExceptionHandler
{
    /// <inheritdoc />
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        log.Failure(exception, "Request failed with an unexpected error.");
        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status500InternalServerError,
            Title = "An error happened.",
            Detail = "The server could not complete the request.",
        };
        await httpContext.Response.WriteAsJsonAsync(problem, options: null, contentType: "application/problem+json", cancellationToken);
        return true;
    }
}

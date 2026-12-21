using NewsFeed.Api.Contracts;
using NewsFeed.Api.HumanVerification;
using NewsFeed.Api.Session;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace NewsFeed.Api.Middleware;

/// <summary>
/// Answers the session endpoint. A GET gives the state of the human check. A POST checks the challenge token and opens the session. It passes every other request to the next step.
/// </summary>
/// <param name="next">The next step of the pipeline.</param>
/// <param name="cookie">The service that signs and reads the session cookie.</param>
/// <param name="options">The settings of the session.</param>
/// <param name="human">The settings of the human check. The site key and the script address go to the browser.</param>
public sealed class HumanSessionMiddleware(RequestDelegate next, SessionCookie cookie, IOptions<SessionPolicyOptions> options, IOptions<HumanVerificationOptions> human)
{
    private const string SessionPath = "/api/v1/session";
    private const string AllowedMethods = "GET, POST";
    private const string ProblemContentType = "application/problem+json";

    /// <summary>
    /// Handles one request.
    /// </summary>
    /// <param name="httpContext">The request context.</param>
    /// <param name="verifier">The service that verifies the challenge token.</param>
    /// <returns>A task that ends when the request is handled.</returns>
    /// <exception cref="NewsFeed.Common.NewsFeedException">The verification service did not give a usable answer.</exception>
    public async Task InvokeAsync(HttpContext httpContext, IHumanVerifier verifier)
    {
        if (!string.Equals(httpContext.Request.Path.Value?.TrimEnd('/'), SessionPath, StringComparison.OrdinalIgnoreCase))
        {
            await next(httpContext);
            return;
        }

        await HandleSessionAsync(httpContext, verifier);
    }

    private async Task HandleSessionAsync(HttpContext httpContext, IHumanVerifier verifier)
    {
        if (HttpMethods.IsGet(httpContext.Request.Method))
        {
            await WriteStateAsync(httpContext);
            return;
        }

        if (HttpMethods.IsPost(httpContext.Request.Method))
        {
            await StartSessionAsync(httpContext, verifier);
            return;
        }

        httpContext.Response.Headers.Allow = AllowedMethods;
        httpContext.Response.StatusCode = StatusCodes.Status405MethodNotAllowed;
    }

    private async Task WriteStateAsync(HttpContext httpContext)
    {
        var required = options.Value.Required;
        var siteKey = string.Empty;
        var scriptUrl = string.Empty;
        if (required)
        {
            siteKey = human.Value.SiteKey;
            scriptUrl = human.Value.ScriptUrl;
        }

        httpContext.Response.Headers.CacheControl = "no-store";
        await httpContext.Response.WriteAsJsonAsync(new SessionResponse
        {
            Required = required,
            SiteKey = siteKey,
            ScriptUrl = scriptUrl,
            Active = cookie.IsValid(httpContext),
        });
    }

    private async Task StartSessionAsync(HttpContext httpContext, IHumanVerifier verifier)
    {
        var request = await ReadRequestAsync(httpContext);
        if (request is null)
        {
            await WriteProblemAsync(httpContext, StatusCodes.Status400BadRequest, "The request is not valid.", "The body must be a JSON object with a challengeToken.");
            return;
        }

        if (options.Value.Required)
        {
            var remoteIp = httpContext.Connection.RemoteIpAddress?.ToString();
            var isHuman = await verifier.VerifyAsync(new VerifyHumanCriteria
            {
                ChallengeToken = request.ChallengeToken,
                RemoteIp = remoteIp,
                Cancellation = httpContext.RequestAborted,
            });
            if (!isHuman)
            {
                await WriteProblemAsync(httpContext, StatusCodes.Status403Forbidden, "The human check is required.", "Open a session with POST /api/v1/session first.");
                return;
            }

            cookie.Open(httpContext);
        }

        httpContext.Response.StatusCode = StatusCodes.Status204NoContent;
    }

    private static async Task<SessionRequest?> ReadRequestAsync(HttpContext httpContext)
    {
        if (!httpContext.Request.HasJsonContentType())
        {
            return null;
        }

        try
        {
            return await httpContext.Request.ReadFromJsonAsync<SessionRequest>(httpContext.RequestAborted);
        }
        catch (System.Text.Json.JsonException)
        {
            return null;
        }
    }

    private static Task WriteProblemAsync(HttpContext httpContext, int status, string title, string detail)
    {
        httpContext.Response.StatusCode = status;
        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = detail,
        };
        return httpContext.Response.WriteAsJsonAsync(problem, options: null, contentType: ProblemContentType, httpContext.RequestAborted);
    }
}

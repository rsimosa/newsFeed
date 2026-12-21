using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;
using NewsFeed.Api.Contracts;
using NewsFeed.Managers;

namespace NewsFeed.Api.Controllers;

/// <summary>
/// Answers the author requests of version 1 of the API.
/// </summary>
/// <param name="feed">The manager that answers the queries.</param>
[ApiController]
[ApiExplorerSettings(GroupName = "v1")]
[Route("api/v1/authors")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, "application/problem+json")]
public sealed class AuthorsController(IFeedManager feed) : ControllerBase
{
    private const string CacheControlValue = "private, max-age=60";

    /// <summary>
    /// Gets the profile of an author.
    /// </summary>
    /// <param name="id">The Hacker News user name.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The profile.</returns>
    [HttpGet("{id}")]
    [ProducesResponseType<AuthorResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status304NotModified)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<ActionResult<AuthorResponse>> GetAuthorAsync(string id, CancellationToken cancellationToken)
    {
        var profile = (await feed.GetAuthorAsync(new GetAuthorCriteria
        {
            Id = id,
            Cancellation = cancellationToken,
        })).Profile;
        if (profile is null)
        {
            return NotFoundProblem();
        }

        if (HasTag(profile.FetchedAt, profile.IsStale))
        {
            return StatusCode(StatusCodes.Status304NotModified);
        }

        return Ok(AuthorsMapper.ToResponse(profile));
    }

    /// <summary>
    /// Gets one page of the stories of an author.
    /// </summary>
    /// <param name="id">The Hacker News user name.</param>
    /// <param name="request">The query string.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The page.</returns>
    [HttpGet("{id}/stories")]
    [ProducesResponseType<StoriesResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status304NotModified)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<ActionResult<StoriesResponse>> GetAuthorStoriesAsync(string id, [FromQuery] AuthorStoriesRequest request, CancellationToken cancellationToken)
    {
        var page = (await feed.GetAuthorStoriesAsync(new GetAuthorStoriesCriteria
        {
            Id = id,
            Query = AuthorsMapper.ToQuery(request),
            Cancellation = cancellationToken,
        })).Page;
        if (page is null)
        {
            return NotFoundProblem();
        }

        if (HasTag(page.UpdatedAt, page.IsStale))
        {
            return StatusCode(StatusCodes.Status304NotModified);
        }

        return Ok(StoriesMapper.ToResponse(page));
    }

    /// <summary>
    /// Sets the cache headers and the entity tag of the answer, and tells whether the browser already has this answer.
    /// </summary>
    /// <param name="updatedAt">The time when the source last confirmed the data.</param>
    /// <param name="isStale">True when the data is the last good copy.</param>
    /// <returns>True when If-None-Match names the tag.</returns>
    private bool HasTag(DateTimeOffset updatedAt, bool isStale)
    {
        Response.Headers.CacheControl = CacheControlValue;
        Response.Headers.Vary = HeaderNames.AcceptEncoding;
        var tag = EntityTags.For(updatedAt, isStale, Request.Path.Value + Request.QueryString.Value);
        Response.Headers.ETag = tag.ToString();
        return EntityTags.Matches(Request.GetTypedHeaders().IfNoneMatch, tag);
    }

    /// <summary>
    /// Makes the 404 answer. It has no entity tag and no cache headers, so a browser does not keep it.
    /// </summary>
    /// <returns>The problem details answer.</returns>
    private ObjectResult NotFoundProblem()
    {
        return Problem(statusCode: StatusCodes.Status404NotFound, title: "The author is not known.");
    }
}

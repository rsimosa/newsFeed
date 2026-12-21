using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;
using NewsFeed.Api.Contracts;
using NewsFeed.Managers;

namespace NewsFeed.Api.Controllers;

/// <summary>
/// Answers the stories requests of version 1 of the API.
/// </summary>
/// <param name="stories">The manager that answers the queries.</param>
[ApiController]
[ApiExplorerSettings(GroupName = "v1")]
[Route("api/v1/stories")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, "application/problem+json")]
public sealed class StoriesController(IFeedManager stories) : ControllerBase
{
    private const string CacheControlValue = "private, max-age=30";

    /// <summary>
    /// Gets one page of the stories of a Hacker News feed.
    /// </summary>
    /// <param name="request">The query string.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The page.</returns>
    [HttpGet("")]
    [ProducesResponseType<StoriesResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status304NotModified)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    public async Task<ActionResult<StoriesResponse>> GetStoriesAsync([FromQuery] StoriesRequest request, CancellationToken cancellationToken)
    {
        var page = (await stories.GetStoriesAsync(new GetStoriesCriteria
        {
            Query = StoriesMapper.ToQuery(request),
            Cancellation = cancellationToken,
        })).Page;
        SetCacheHeaders();
        var tag = EntityTags.ForPage(page, Request.QueryString.Value);
        Response.Headers.ETag = tag.ToString();
        if (EntityTags.Matches(Request.GetTypedHeaders().IfNoneMatch, tag))
        {
            return StatusCode(StatusCodes.Status304NotModified);
        }

        return Ok(StoriesMapper.ToResponse(page));
    }

    /// <summary>
    /// Gets the first comments of a story.
    /// </summary>
    /// <param name="id">The identifier of the story.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The comments.</returns>
    [HttpGet("{id}/comments")]
    [ProducesResponseType<CommentsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    public async Task<ActionResult<CommentsResponse>> GetCommentsAsync(long id, CancellationToken cancellationToken)
    {
        var result = await stories.GetCommentsAsync(new GetCommentsCriteria
        {
            StoryId = id,
            Cancellation = cancellationToken,
        });
        SetCacheHeaders();
        return Ok(StoriesMapper.ToCommentsResponse(result));
    }

    private void SetCacheHeaders()
    {
        Response.Headers.CacheControl = CacheControlValue;
        Response.Headers.Vary = HeaderNames.AcceptEncoding;
    }
}

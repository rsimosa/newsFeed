using Microsoft.AspNetCore.Mvc;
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
[ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, "application/problem+json")]
public sealed class StoriesController(IFeedManager stories) : ControllerBase
{
    /// <summary>
    /// Gets one page of the stories of a Hacker News feed.
    /// </summary>
    /// <param name="request">The query string.</param>
    /// <param name="cancellationToken">A token that cancels the request.</param>
    /// <returns>The page.</returns>
    [HttpGet("")]
    [ProducesResponseType<StoriesResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    public async Task<ActionResult<StoriesResponse>> GetStoriesAsync([FromQuery] StoriesRequest request, CancellationToken cancellationToken)
    {
        var result = await stories.GetStoriesAsync(new GetStoriesCriteria
        {
            Query = StoriesMapper.ToQuery(request),
            Cancellation = cancellationToken,
        });
        return Ok(StoriesMapper.ToResponse(result.Page));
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
        return Ok(StoriesMapper.ToCommentsResponse(result));
    }
}

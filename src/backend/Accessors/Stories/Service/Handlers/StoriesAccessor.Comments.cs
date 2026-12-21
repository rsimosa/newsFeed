using System.Diagnostics;
using NewsFeed.Common;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors;

public sealed partial class StoriesAccessor
{
    private static readonly TimeSpan CommentsFreshFor = TimeSpan.FromMinutes(5);

    /// <inheritdoc />
    public async Task<GetStoryCommentsResult> GetCommentsAsync(GetStoryCommentsCriteria criteria)
    {
        var storyId = criteria.StoryId;
        var limit = criteria.Limit;
        var cancellationToken = criteria.Cancellation;
        try
        {
            var result = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<IReadOnlyList<Comment>>
            {
                Key = $"comments:{storyId}:{limit}",
                Fetch = token => LoadCommentsAsync(storyId, limit, token),
                FreshFor = CommentsFreshFor,
                Cancellation = cancellationToken,
            });
            return new GetStoryCommentsResult { Comments = result.Value };
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning(exception, "Comments of story {Id}: Hacker News did not answer.", storyId);
            throw new NewsFeedException("The comments are not available.", exception);
        }
    }

    private async Task<IReadOnlyList<Comment>> LoadCommentsAsync(long storyId, int limit, CancellationToken cancellationToken)
    {
        var started = Stopwatch.GetTimestamp();
        var stats = new LoadStats();
        var story = await ReadItemAsync(storyId, cancellationToken);
        var comments = new List<Comment>();
        if (story is not null && !story.Deleted && !story.Dead && story.Kids is not null)
        {
            comments = await GetCommentListAsync(story.Kids.Take(limit).ToArray(), stats, cancellationToken);
        }

        log.Information("Comments of story {Id}: cache miss. Loaded {Comments} comments in {DurationMs} ms.", storyId, comments.Count, (long)Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        return comments;
    }

    private async Task<List<Comment>> GetCommentListAsync(long[] ids, LoadStats stats, CancellationToken cancellationToken)
    {
        var comments = new Comment?[ids.Length];
        var parallel = new ParallelOptions
        {
            MaxDegreeOfParallelism = settings.MaxConcurrency,
            CancellationToken = cancellationToken,
        };

        await Parallel.ForEachAsync(
            Enumerable.Range(0, ids.Length),
            parallel,
            async (index, token) => comments[index] = await GetCommentAsync(ids[index], stats, token));

        if (ids.Length > 0 && stats.CommentFailures == ids.Length)
        {
            throw new NewsFeedException("No comment of the story could be loaded.");
        }

        return comments.OfType<Comment>().ToList();
    }

    private async Task<Comment?> GetCommentAsync(long id, LoadStats stats, CancellationToken cancellationToken)
    {
        try
        {
            return Mapper.MapComment(await ReadItemAsync(id, cancellationToken));
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning(exception, "Comment {Id} could not be loaded and is left out.", id);
            Interlocked.Increment(ref stats.CommentFailures);
            return null;
        }
    }
}

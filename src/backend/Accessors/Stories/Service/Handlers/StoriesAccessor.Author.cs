using System.Diagnostics;
using NewsFeed.Common;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors;

public sealed partial class StoriesAccessor
{
    /// <inheritdoc />
    public async Task<GetAuthorProfileResult> GetAuthorAsync(GetAuthorProfileCriteria criteria)
    {
        var cancellationToken = criteria.Cancellation;
        try
        {
            await ReadUpdatesAsync(cancellationToken);
            var result = await ReadProfileAsync(criteria.Id, cancellationToken);
            var profile = result.Value;
            if (profile is not null && result.IsStale)
            {
                profile = profile with { IsStale = true };
            }

            return new GetAuthorProfileResult { Profile = profile };
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning(exception, "Author {Author}: Hacker News did not answer and there is no profile to serve.", criteria.Id);
            throw new NewsFeedException("The author is not available.", exception);
        }
    }

    private Task<CacheResult<AuthorProfile?>> ReadProfileAsync(string id, CancellationToken cancellationToken)
    {
        return cache.GetOrUpdateAsync(new UpdateCacheCriteria<AuthorProfile?>
        {
            Key = AuthorKey(id),
            Fetch = token => LoadProfileAsync(id, token),
            FreshFor = AuthorFreshFor,
            Cancellation = cancellationToken,
        });
    }

    private async Task<AuthorProfile?> LoadProfileAsync(string id, CancellationToken cancellationToken)
    {
        var started = Stopwatch.GetTimestamp();
        var user = await client.GetUserAsync(id, settings.MaxUserBytes, cancellationToken);
        var profile = Mapper.MapAuthor(user, settings.MaxAuthorItems, time.GetUtcNow());
        log.Information("Author {Author}: profile cache miss. Loaded the profile in {DurationMs} ms.", id, (long)Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        return profile;
    }
}

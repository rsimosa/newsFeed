using System.Diagnostics;
using NewsFeed.Common;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors;

public sealed partial class StoriesAccessor
{
    /// <inheritdoc />
    public async Task<GetAuthorStoriesPageResult> GetAuthorStoriesAsync(GetAuthorStoriesPageCriteria criteria)
    {
        var id = criteria.Id;
        var cancellationToken = criteria.Cancellation;
        try
        {
            var result = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<StoriesSnapshot?>
            {
                Key = AuthorStoriesKey(id),
                Fetch = token => LoadAuthorStoriesAsync(id, token),
                FreshFor = AuthorFreshFor,
                Cancellation = cancellationToken,
            });
            var snapshot = result.Value;
            if (snapshot is null)
            {
                return new GetAuthorStoriesPageResult { Page = null };
            }

            if (result.IsStale)
            {
                snapshot = snapshot with { IsStale = true };
            }

            return new GetAuthorStoriesPageResult { Page = GetAuthorPage(snapshot, criteria.Query) };
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning(exception, "Author {Author}: the stories could not be loaded and there is no list to serve.", id);
            throw new NewsFeedException("The author is not available.", exception);
        }
    }

    private static StoriesPage GetAuthorPage(StoriesSnapshot snapshot, StoriesQuery query)
    {
        var authorQuery = query with
        {
            Feed = FeedKind.Top, // GetPage does not read the feed. The field is required.
            Trending = false,
            OnlyWithLink = false,
            Sort = StoriesSort.Rank,
        };
        var page = StoriesQueryRules.GetPage(snapshot, authorQuery);
        return page with { Stories = page.Stories.Select(story => story with { IsTrending = false }).ToList() };
    }

    private async Task<StoriesSnapshot?> LoadAuthorStoriesAsync(string id, CancellationToken cancellationToken)
    {
        var started = Stopwatch.GetTimestamp();
        var stats = new LoadStats();
        await ReadUpdatesAsync(cancellationToken);
        var profileResult = await ReadProfileAsync(id, cancellationToken);
        if (profileResult.IsStale)
        {
            throw new NewsFeedException("The profile of the author is not fresh, so the list is not loaded.");
        }

        var profile = profileResult.Value;
        if (profile is null)
        {
            return null;
        }

        var ids = profile.RecentIds.ToArray();
        var items = await ReadStoriesAsync(ids, stats, cancellationToken);
        if (ids.Length > 0 && stats.ItemFailures == ids.Length)
        {
            throw new NewsFeedException("No item of the author could be loaded.");
        }

        var ranked = items
            .OfType<Story>()
            .Select((story, index) => story with { Rank = index + 1 })
            .ToList();
        log.Information("Author {Author}: stories cache miss. Loaded {Stories} stories with {ItemRequests} item requests in {DurationMs} ms.", id, ranked.Count, stats.ItemRequests, (long)Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        return new StoriesSnapshot
        {
            Stories = ranked,
            FetchedAt = time.GetUtcNow(),
        };
    }
}

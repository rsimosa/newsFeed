using System.Diagnostics;
using System.Globalization;
using Microsoft.Extensions.Options;
using NewsFeed.Common;
using NewsFeed.Utilities;

namespace NewsFeed.Accessors;

/// <summary>
/// Reads the stories and the comments of Hacker News through a cache that shares each load between the callers.
/// </summary>
public sealed partial class StoriesAccessor : IStoriesAccessor
{
    private const string UpdatesKey = "updates";

    private static readonly TimeSpan ItemFreshFor = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan UpdatesFreshFor = TimeSpan.FromSeconds(10);
    private static readonly TimeSpan AuthorFreshFor = TimeSpan.FromMinutes(10);

    private readonly HackerNewsHttpClient client;
    private readonly ICacheUtility cache;
    private readonly StoriesOptions settings;
    private readonly TimeProvider time;
    private readonly ILog<StoriesAccessor> log;

    /// <summary>
    /// Creates the accessor.
    /// </summary>
    /// <param name="client">The client of the Hacker News API.</param>
    /// <param name="cache">The cache.</param>
    /// <param name="options">The settings.</param>
    /// <param name="time">The clock.</param>
    /// <param name="log">The log.</param>
    public StoriesAccessor(
        HackerNewsHttpClient client,
        ICacheUtility cache,
        IOptions<StoriesOptions> options,
        TimeProvider time,
        ILog<StoriesAccessor> log)
    {
        this.client = client;
        this.cache = cache;
        settings = options.Value;
        this.time = time;
        this.log = log;
    }

    private static string PollOptionKey(long id)
    {
        return $"pollopt:{id}";
    }

    private sealed class LoadStats
    {
        public int ItemRequests;
        public int CommentFailures;
        public int ItemFailures;
    }

    private static string ItemKey(long id)
    {
        return $"item:{id}";
    }

    private static string AuthorKey(string id)
    {
        return $"author:{id}";
    }

    private static string AuthorStoriesKey(string id)
    {
        return $"author-stories:{id}";
    }

    /// <summary>
    /// Gets the current snapshot of a feed. The accessor loads the feed again when the cached snapshot is no longer fresh.
    /// </summary>
    /// <param name="feed">The feed.</param>
    /// <param name="cancellationToken">The token that cancels the wait of this caller.</param>
    /// <returns>The snapshot.</returns>
    /// <exception cref="NewsFeedException">The feed could not be loaded.</exception>
    internal async Task<StoriesSnapshot> GetSnapshotAsync(FeedKind feed, CancellationToken cancellationToken = default)
    {
        var listPath = ListPath(feed);
        try
        {
            var result = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<StoriesSnapshot>
            {
                Key = $"feed:{feed}",
                Fetch = token => LoadFeedAsync(feed, listPath, token),
                FreshFor = settings.FreshFor,
                Cancellation = cancellationToken,
            });
            if (result.IsStale)
            {
                return result.Value with { IsStale = true };
            }

            return result.Value;
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning(exception, "Feed {Feed}: Hacker News did not answer and there is no snapshot to serve.", feed);
            throw new NewsFeedException("The stories are not available.", exception);
        }
    }

    private static string ListPath(FeedKind feed)
    {
        switch (feed)
        {
            case FeedKind.Top:
                return "topstories.json";
            case FeedKind.New:
                return "newstories.json";
            case FeedKind.Best:
                return "beststories.json";
            case FeedKind.Ask:
                return "askstories.json";
            case FeedKind.Show:
                return "showstories.json";
            case FeedKind.Job:
                return "jobstories.json";
            default:
                throw new ArgumentOutOfRangeException(nameof(feed), feed, "Hacker News has no such feed.");
        }
    }

    private Task<HnItemResponse?> ReadItemAsync(long id, CancellationToken cancellationToken)
    {
        return client.GetItemAsync(id, settings.MaxItemBytes, cancellationToken);
    }

    private async Task<StoriesSnapshot> LoadFeedAsync(FeedKind feed, string listPath, CancellationToken cancellationToken)
    {
        var started = Stopwatch.GetTimestamp();
        var stats = new LoadStats();
        var ids = await client.GetIdsAsync(listPath, settings.MaxListBytes, cancellationToken)
            ?? throw new NewsFeedException("The story list is empty.");
        await ReadUpdatesAsync(cancellationToken);
        var loaded = await GetStoriesAsync(ids.Take(settings.MaxStories).ToArray(), stats, cancellationToken);
        var stories = await AddPollOptionsAsync(loaded, stats, cancellationToken);
        var ranked = stories
            .Select((story, index) => story with { Rank = index + 1 })
            .ToList();
        var snapshot = new StoriesSnapshot
        {
            Stories = ranked,
            FetchedAt = time.GetUtcNow(),
        };
        log.Information("Feed {Feed}: cache miss. Loaded {Stories} stories with {ItemRequests} item requests in {DurationMs} ms.", feed, ranked.Count, stats.ItemRequests, (long)Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        return snapshot;
    }

    private Task<CacheResult<IReadOnlyList<long>>> ReadUpdatesAsync(CancellationToken cancellationToken)
    {
        return cache.GetOrUpdateAsync(new UpdateCacheCriteria<IReadOnlyList<long>>
        {
            Key = UpdatesKey,
            Fetch = LoadUpdatesAsync,
            FreshFor = UpdatesFreshFor,
            Cancellation = cancellationToken,
        });
    }

    private async Task<IReadOnlyList<Story>> GetStoriesAsync(long[] ids, LoadStats stats, CancellationToken cancellationToken)
    {
        var stories = await ReadStoriesAsync(ids, stats, cancellationToken);
        var loaded = stories.OfType<Story>().ToList();
        if (ids.Length > 0 && loaded.Count == 0)
        {
            throw new NewsFeedException("No story of the feed could be loaded.");
        }

        return loaded;
    }

    private async Task<Story?[]> ReadStoriesAsync(long[] ids, LoadStats stats, CancellationToken cancellationToken)
    {
        var stories = new Story?[ids.Length];
        var parallel = new ParallelOptions
        {
            MaxDegreeOfParallelism = settings.MaxConcurrency,
            CancellationToken = cancellationToken,
        };

        await Parallel.ForEachAsync(
            Enumerable.Range(0, ids.Length),
            parallel,
            async (index, token) => stories[index] = await GetStoryAsync(ids[index], stats, token));

        return stories;
    }

    private async Task<IReadOnlyList<Story>> AddPollOptionsAsync(IReadOnlyList<Story> stories, LoadStats stats, CancellationToken cancellationToken)
    {
        var pairs = stories
            .Where(story => story.Poll is not null)
            .SelectMany(story => story.Poll!.OptionIds.Select(optionId => (PollId: long.Parse(story.Id, CultureInfo.InvariantCulture), OptionId: optionId)))
            .ToArray();
        if (pairs.Length == 0)
        {
            return stories;
        }

        var options = new PollOption?[pairs.Length];
        var parallel = new ParallelOptions
        {
            MaxDegreeOfParallelism = settings.MaxConcurrency,
            CancellationToken = cancellationToken,
        };

        await Parallel.ForEachAsync(
            Enumerable.Range(0, pairs.Length),
            parallel,
            async (index, token) => options[index] = await GetPollOptionAsync(pairs[index].PollId, pairs[index].OptionId, stats, token));

        var next = 0;
        var result = new List<Story>(stories.Count);
        foreach (var story in stories)
        {
            if (story.Poll is null)
            {
                result.Add(story);
                continue;
            }

            var kept = new List<PollOption>();
            foreach (var optionId in story.Poll.OptionIds)
            {
                var option = options[next++];
                if (option is not null)
                {
                    kept.Add(option);
                }
            }

            result.Add(story with { Poll = story.Poll with { Options = kept } });
        }

        return result;
    }

    private async Task<PollOption?> GetPollOptionAsync(long pollId, long id, LoadStats stats, CancellationToken cancellationToken)
    {
        try
        {
            var result = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<PollOption?>
            {
                Key = PollOptionKey(id),
                Fetch = token => LoadPollOptionAsync(pollId, id, stats, token),
                FreshFor = ItemFreshFor,
                Cancellation = cancellationToken,
            });
            return result.Value;
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning(exception, "Poll option {Id} could not be loaded and is left out.", id);
            return null;
        }
    }

    private async Task<PollOption?> LoadPollOptionAsync(long pollId, long id, LoadStats stats, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref stats.ItemRequests);
        return Mapper.MapPollOption(await ReadItemAsync(id, cancellationToken), pollId);
    }

    private async Task<Story?> GetStoryAsync(long id, LoadStats stats, CancellationToken cancellationToken)
    {
        try
        {
            var result = await cache.GetOrUpdateAsync(new UpdateCacheCriteria<Story?>
            {
                Key = ItemKey(id),
                Fetch = token => LoadStoryAsync(id, stats, token),
                FreshFor = ItemFreshFor,
                Cancellation = cancellationToken,
            });
            return result.Value;
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning(exception, "Story {Id} could not be loaded and is left out.", id);
            Interlocked.Increment(ref stats.ItemFailures);
            return null;
        }
    }

    private async Task<Story?> LoadStoryAsync(long id, LoadStats stats, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref stats.ItemRequests);
        return Mapper.MapStory(await ReadItemAsync(id, cancellationToken), settings);
    }

    private async Task<IReadOnlyList<long>> LoadUpdatesAsync(CancellationToken cancellationToken)
    {
        try
        {
            var updates = await client.GetUpdatesAsync(settings.MaxListBytes, cancellationToken);
            IReadOnlyList<long> changed = updates?.Items ?? [];
            foreach (var id in changed)
            {
                cache.Remove(new RemoveCacheCriteria { Key = ItemKey(id) });
                cache.Remove(new RemoveCacheCriteria { Key = PollOptionKey(id) });
            }

            foreach (var author in updates?.Profiles ?? [])
            {
                cache.Remove(new RemoveCacheCriteria { Key = AuthorKey(author) });
                cache.Remove(new RemoveCacheCriteria { Key = AuthorStoriesKey(author) });
            }

            return changed;
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            log.Warning(exception, "The list of updated items could not be read. Cached items are kept.");
            return [];
        }
    }
}

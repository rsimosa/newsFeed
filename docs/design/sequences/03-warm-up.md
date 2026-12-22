# Warm up the cache at start-up

Runs once after the app starts. It does not block the first requests.

```mermaid
sequenceDiagram
    participant P as Program<br/>ApplicationStarted
    participant F as FeedManager<br/>orders the steps
    participant A as StoriesAccessor<br/>reads through the cache
    participant U as CacheUtility<br/>in memory
    participant H as HackerNewsHttpClient<br/>Firebase, read only
    P->>F: 1 WarmUpAsync(CancellationToken), not awaited
    F->>A: 2 WarmUpAsync(CancellationToken)
    A->>A: 3 all six feeds at the same time: Top, New, Best, Ask, Show, Job
    A->>U: 4 GetOrUpdateAsync(feed:{feed}, the fetch)
    U->>H: 5 run the fetch: GET {feed}stories.json, updates.json, then item/{id}.json (the same steps as diagram 01)
    H-->>U: 6 the ids, the changed items (updates.json), and the items
    U->>U: 7 keep the stories with ranks (fresh 5 min, kept 1 hour)
    U-->>A: 8 the snapshot
    alt a feed fails
        H-->>U: 9 exception after the retries
        U-->>A: 10 no old value: the error goes to the accessor
        A-->>A: 11 a warning is logged, the other feeds still load
    end
```

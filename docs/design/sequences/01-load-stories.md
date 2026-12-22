# Load a page of stories

GET /api/v1/stories

```mermaid
sequenceDiagram
    participant S as Angular SPA<br/>stories client
    participant C as StoriesController<br/>maps the query
    participant F as FeedManager<br/>checks the query, orders the steps
    participant A as StoriesAccessor<br/>reads the page of the top feed
    participant U as CacheUtility<br/>in memory
    participant H as HackerNewsHttpClient<br/>calls the Hacker News API
    S->>C: 1 GET /api/v1/stories
    C->>F: 2 GetStoriesAsync(GetStoriesCriteria)
    F->>F: 3 Validate(query): page and page size (else 400, nothing else runs)
    F->>A: 4 GetStoriesAsync(GetFeedStoriesCriteria)
    A->>U: 5 GetOrUpdateAsync(feed:Top)
    alt the snapshot is fresh
        U-->>A: 6 CacheResult of StoriesSnapshot
    else the snapshot is old or missing
        U->>H: 7 GetIdsAsync(topstories.json)
        H-->>U: 8 ids
        U->>H: 9 GetItemAsync(id) for each id
        H-->>U: 10 HnItemResponse
        loop each option id of each poll, at most MaxConcurrency at once
            A->>U: 11 GetOrUpdateAsync(pollopt:{id})
            Note over U,H: key pollopt:{id}, 15 min
            U->>H: 12 GetItemAsync(optionId)
            H-->>U: 13 HnItemResponse
            Note over U,H: one option, or none
        end
        A->>A: 14 A failed option: log the warning, leave the option out
        U-->>A: 15 the new snapshot
    end
    A-->>F: 16 GetFeedStoriesResult
    F-->>C: 17 GetStoriesResult
    C->>S: 18 200 StoriesResponse
```

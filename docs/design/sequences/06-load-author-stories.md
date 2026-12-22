# Load a page of an author's stories

GET /api/v1/authors/{id}/stories?page&pageSize&search

```mermaid
sequenceDiagram
    participant B as Browser<br/>Angular SPA
    participant C as AuthorsController<br/>maps and calls
    participant F as FeedManager<br/>checks the id, orders the steps
    participant A as StoriesAccessor<br/>reads the author
    participant U as ICacheUtility<br/>in memory
    participant H as HackerNewsHttpClient<br/>calls the Hacker News API
    B->>C: 1 GET /api/v1/authors/{id}/stories?page&pageSize&search
    C->>F: 2 GetAuthorStoriesAsync(GetAuthorStoriesCriteria)
    F->>F: 3 ValidateAuthorId + Validate(StoriesQuery)
    F->>A: 4 GetAuthorStoriesAsync(GetAuthorStoriesPageCriteria)
    A->>U: 5 GetOrUpdateAsync("author-stories:{id}", 10 min)
    alt not fresh
        U->>U: 6 GetOrUpdateAsync("updates"), then "author:{id}"
        loop first MaxAuthorItems ids, 8 at a time
            U->>U: 7 GetOrUpdateAsync("item:{itemId}", 15 min)
            U->>H: 8 GetItemAsync(itemId) on miss -> Mapper.MapStory -> Story?
        end
        U-->>U: 9 StoriesSnapshot (stories in submitted order, ranked)
    end
    A->>A: 10 StoriesQueryRules.GetPage, IsTrending = false
    A-->>F: 11 GetAuthorStoriesPageResult (StoriesPage?)
    F-->>C: 12 GetAuthorStoriesResult
    alt Page is null
        C-->>B: 13 404 problem details
    else every item failed, no kept value
        C-->>B: 14 503 Retry-After 5
    else otherwise
        C->>B: 15 200 StoriesResponse, ETag, private max-age=60 (or 304)
    end
```

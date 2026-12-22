# Load the comments of a story

GET /api/v1/stories/{id}/comments

```mermaid
sequenceDiagram
    participant S as Angular SPA<br/>HumanCheck + stories client
    participant C as StoriesController<br/>api/v1/stories/{id}/comments
    participant F as FeedManager<br/>checks the id, orders the steps
    participant A as StoriesAccessor<br/>reads through the cache
    participant U as CacheUtility<br/>in memory
    participant H as HackerNewsHttpClient<br/>Firebase, read only
    S->>C: 1 GET .../stories/{id}/comments
    C->>F: 2 GetCommentsAsync(GetCommentsCriteria)
    F->>F: 3 Validate(id): 0 to 12 digits (else 400, nothing else runs)
    F->>A: 4 GetCommentsAsync(GetStoryCommentsCriteria)
    A->>U: 5 GetOrUpdateAsync(comments:{id}:3, the fetch)
    alt the entry is in memory (5 min)
        U-->>A: 6 the comments
    else the entry is old or missing
        U->>H: 7 run the fetch: GET item/{id}.json, then item/{kid}.json for the first kids
        H-->>U: 8 items (deleted and dead are skipped)
        U->>U: 9 keep the 3 comments, plain text
        U-->>A: 10 the comments
    end
    A-->>F: 11 GetStoryCommentsResult
    F-->>C: 12 GetCommentsResult
    C->>S: 13 200 CommentsResponse
```

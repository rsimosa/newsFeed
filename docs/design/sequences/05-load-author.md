# Load an author profile

GET /api/v1/authors/{id}

```mermaid
sequenceDiagram
    participant B as Browser<br/>Angular SPA
    participant M as HumanSessionMiddleware<br/>guards the author routes
    participant C as AuthorsController<br/>maps and calls
    participant F as FeedManager<br/>checks the id, orders the steps
    participant A as StoriesAccessor<br/>reads the author
    participant U as ICacheUtility<br/>in memory
    participant H as HackerNewsHttpClient<br/>calls the Hacker News API
    B->>M: 1 GET /api/v1/authors/{id}
    M->>C: 2 next (session valid or not required)
    C->>F: 3 GetAuthorAsync(GetAuthorCriteria)
    F->>F: 4 ValidateAuthorId (400 RequestNotValidException)
    F->>A: 5 GetAuthorAsync(GetAuthorProfileCriteria)
    A->>U: 6 GetOrUpdateAsync("updates")
    U-->>A: 7 item ids (fetch removes item, author, author-stories keys)
    A->>U: 8 GetOrUpdateAsync("author:{id}", 10 min)
    alt not fresh
        U->>H: 9 GetUserAsync(id, MaxUserBytes)
        H-->>U: 10 HnUserResponse? -> Mapper.MapAuthor -> AuthorProfile?
        U-->>A: 11 CacheResult<AuthorProfile?>
    end
    alt failed, no kept value
        A-->>C: 12 NewsFeedException -> 503 Retry-After 5
    end
    A-->>F: 13 GetAuthorProfileResult
    F-->>C: 14 GetAuthorResult
    alt Profile is null
        C-->>B: 15 404 problem details
    else otherwise
        C->>B: 16 200 AuthorResponse, ETag, private max-age=60 (or 304)
    end
```

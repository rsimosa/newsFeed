# ADR 0001: In-memory cache

- Status: accepted
- Date: 2026-12-20
- Issue: #55

## Context

The API has no cache. Later tasks keep the stories of Hacker News in a cache.
The cache must hold data between requests and must share one fetch among the callers of a key.

## Options

| Option                                          | For                          | Against                                                    |
| ----------------------------------------------- | ---------------------------- | ---------------------------------------------------------- |
| Cache in the memory of the API process (chosen) | No extra service to host.    | Each process has its own data.                             |
| Redis                                           | One cache for all processes. | Redis costs money. The volume of the app does not need it. |

## Decision

We select a cache in the memory of the API process. We do not select Redis.
Redis costs money, and the volume of the app does not need it.

## Consequences

- The app has no second service to host or pay for.
- The data is lost when the process restarts. The cache fills again from Hacker News.
- A cap on the number of entries (`Cache:MaxEntries`) limits the memory that the cache uses.

## AI involvement

- Proposed by AI: none.
- Decision (accepted, changed, or rejected): accepted. The owner selected the in-memory cache and did not select Redis.
- Reason: Redis costs money, and the volume of the app does not need it.

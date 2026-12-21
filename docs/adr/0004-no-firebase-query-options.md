# ADR 0004: Call fixed paths, without Firebase query options

- Status: accepted
- Date: 2026-12-21
- Issue: none
- Related: [ADR 0001](0001-in-memory-cache.md), [ADR 0002](0002-hacker-news-lists-not-maxitem.md)

## Context

Hacker News runs on Firebase. The REST API accepts query parameters, for example `orderBy`, `limitToFirst` and `print=pretty`. We tested `topstories.json?orderBy="$key"&limitToFirst=3`: it works. `limitToFirst` without `orderBy` gives an error.
The full list `topstories.json` is 4,501 bytes (500 ids). Hacker News has no search. The API does the search, the sort and the paging on the cached list.

## Options

| Option                                | For                                      | Against                                                                                                                      |
| ------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Send query options to Hacker News     | Less data for each request.              | Many different URLs, so the cache hits less. The saving is small (a list is about 4.5 KB). Hacker News cannot search for us. |
| Call fixed paths, no options (chosen) | One URL and one cache key for each list. | We download the whole list.                                                                                                  |

## Decision

We call fixed paths and send no query options.
The lists are small, and our cache works best with one URL for each list. The options cannot move our search or our paging to Hacker News.

## Consequences

- The cache has few keys and the code has no query builder.
- Each refresh of a list downloads up to 500 ids (about 4.5 KB).
- If a list grows or a path becomes costly, this ADR must be replaced.

## AI involvement

1. The AI proposed this decision. The AI tested the options on the live API and added the result to the context. The owner accepted the decision.

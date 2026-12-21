# ADR 0002: Use the six lists, not maxitem

- Status: accepted
- Date: 2026-12-21
- Issue: none
- Related: [ADR 0001](0001-in-memory-cache.md)

## Context

Hacker News gives six ranked lists: `topstories`, `newstories` and `beststories` hold up to 500 ids each. `askstories`, `showstories` and `jobstories` hold up to 200 ids each. `topstories` also holds jobs.
`maxitem.json` gives the highest item id. A client can walk down from this id to find new items.
The API keeps up to 500 ids of each list (`MaxStories`). The search and the paging run on the cached list of the feed that the user selects.

## Options

| Option                        | For                                                                    | Against                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Walk down from `maxitem.json` | Finds every new item.                                                  | One request for each id. Most ids are comments. The ranked order is lost and we must rebuild it. |
| Use the six lists (chosen)    | Hacker News does the ranking. One request gives all the ids of a feed. | A story that is in no list is not found.                                                         |

## Decision

We use the six lists and `updates.json`. We do not use `maxitem.json`.
The lists give the ranked stories in a few requests. Walking ids costs many requests on a free tier and returns items that the app does not show.

## Consequences

- The app makes few requests to Hacker News.
- The search covers only the stories in the list of the selected feed: up to 500, or up to 200 for Ask, Show and Job.
- A feature that needs every item must replace this ADR.

## AI involvement

1. The AI proposed this decision and the reason. The owner accepted it.
2. The owner asked if the app fetches the lists or filters one list. The AI checked the code and found that each feed is its own list. The AI added the list sizes and the search limit to this ADR.

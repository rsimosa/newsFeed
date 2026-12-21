# Hacker News API facts

Measured on 2026-12-15 from one machine. The spike made 554 requests. Base URL: `https://hacker-news.firebaseio.com/v0/`. Source: https://github.com/HackerNews/API

## Endpoints

| Endpoint           | Use                                              |
| ------------------ | ------------------------------------------------ |
| `topstories.json`  | Up to 500 story IDs in rank order.               |
| `newstories.json`  | Up to 500 story IDs, newest first. About 4.5 KB. |
| `beststories.json` | Up to 200 story IDs, best first.                 |
| `showstories.json` | Up to 200 story IDs of Show HN.                  |
| `askstories.json`  | Up to 200 story IDs of Ask HN.                   |
| `jobstories.json`  | Up to 200 story IDs of job posts.                |
| `item/<id>.json`   | One item.                                        |
| `maxitem.json`     | The highest item ID.                             |
| `updates.json`     | Changed items and profiles.                      |

## Limits and headers

- The README of the API says: "There is currently no rate limit". All 554 requests returned `200`.
- `Cache-Control: no-cache`. CORS: `Access-Control-Allow-Origin: *`. A preflight request returns `200`.
- Firebase behavior, not in the HN docs: send `X-Firebase-ETag: true` to get an `ETag`. Then `If-None-Match` returns `304`. The app does not use it, because `updates.json` names the changed items.
- `?orderBy="$key"&limitToFirst=3` works. `limitToFirst` alone returns `400`. `orderBy="$value"` returns `400`.
- Server-sent events exist (`Accept: text/event-stream`). The app does not use them.

## Item shape (sample of 500 new stories)

| Field         | Type                  | Optional                                          |
| ------------- | --------------------- | ------------------------------------------------- |
| `id`          | number                | no                                                |
| `type`        | string                | no (all 500 were `story`)                         |
| `by`          | string                | no in the sample                                  |
| `time`        | number (Unix seconds) | no                                                |
| `title`       | string                | no (longest: 80 characters)                       |
| `score`       | number                | no                                                |
| `descendants` | number                | no                                                |
| `url`         | string                | yes (22 of 500, 4.4%, had none)                   |
| `kids`        | number[]              | yes                                               |
| `text`        | string (HTML)         | yes (up to 4,233 characters). The app ignores it. |

- URL schemes: 474 `https`, 4 `http`. Longest URL: 216 characters. The app accepts only absolute `http` and `https` URLs.
- No item was `dead` or `deleted`. The API docs say these flags exist, and a deleted item can return a `null` body. The app skips both.

## Items to skip

- Skip an item with `deleted` or `dead` set to true, and an item whose body is `null`.
- Skip an item whose `type` is not `story`. The list holds only stories, but the check costs nothing.
- Keep a story without a `url`. Its title opens its Hacker News discussion.

## Timing

| Measure                    | Value                                                   |
| -------------------------- | ------------------------------------------------------- |
| List request               | about 55 ms warm, 225 ms cold                           |
| Item request               | p50 53 ms, p95 62 to 83 ms                              |
| 500 items at concurrency 8 | 3.58 s                                                  |
| New stories                | about 1.2 a minute (500 stories span about 412 minutes) |

Azure latency is not measured.

## Facts that change the design

- A full load takes seconds, so the API loads every feed at the start and all callers share one load.
- A reload needs only about 1 or 2 new items a minute, so it fetches only the items that are not in the cache.
- The first page can come from the list and 20 items in 0.2 to 0.5 s. The API does not use this fact, because the warm start loads every feed.
- 22 of 500 stories have no URL, so the UI handles a story without a link.
- The cache of 500 trimmed stories is about 250 KB.

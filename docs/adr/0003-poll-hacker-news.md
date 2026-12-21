# ADR 0003: Poll Hacker News, do not stream it

- Status: accepted
- Date: 2026-12-21
- Issue: none
- Related: [ADR 0001](0001-in-memory-cache.md), [ADR 0002](0002-hacker-news-lists-not-maxitem.md)

## Context

Hacker News runs on Firebase. Firebase can push each change to a client over a long connection (server-sent events). The README of the API says to use a Firebase client library when possible.
The app runs on the free Azure tier (F1). The plan limits the compute time, and the app sleeps when nobody uses it.
The API has a cache with a fresh time of 5 minutes. `updates.json` lists the items that changed lately.

## Options

| Option                                              | For                                                     | Against                                                                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stream the changes (long connection)                | A change arrives at once.                               | One open connection for each feed. Rules for reconnect and for fallback. A second push channel to the browser. A sleeping app loses the connection. |
| Cache with a fresh time and `updates.json` (chosen) | No open connection. Work happens only when a user asks. | The data can be 5 minutes old.                                                                                                                      |

## Decision

We poll Hacker News. We do not stream changes.
A connection that stays open does not fit a free plan where the app sleeps. A reader of a news list does not need a change in less than 5 minutes.

## Consequences

- The app works when the host sleeps and starts again.
- A reader can see data that is up to 5 minutes old.
- A feature that needs live updates must replace this ADR, and must change the hosting plan.

## AI involvement

1. The AI proposed the options. The owner gave the reason: the app runs on the free tier, and polling is simpler under that limit. The owner accepted the decision.

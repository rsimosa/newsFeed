# ADR 0005: Limit the cache to 10,000 entries

- Status: accepted
- Date: 2026-12-21
- Issue: none
- Related: [ADR 0001](0001-in-memory-cache.md)

## Context

The cache lives in the memory of the API process (ADR 0001). The app runs on the free Azure tier (F1), which has little memory.
The setting `Cache:MaxEntries` in `appsettings.json` is 10,000. The app does not start when the value is 0 or less. When the cache is full, it removes the entries that expire first.
The six feeds use up to about 1,600 entries. We did not measure the size of one entry.

## Options

| Option                             | For                                                  | Against                                                                      |
| ---------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| No limit                           | Nothing is removed before it expires.                | The memory grows with each new key. The process can run out of memory on F1. |
| A limit of 10,000 entries (chosen) | The memory has an upper bound that fits the F1 plan. | A full cache removes entries early, and the next request loads them again.   |

## Decision

We limit the cache to 10,000 entries. The reason is the F1 plan: the app must stay inside its small memory.

## Consequences

- The memory use of the cache has an upper bound.
- A burst of many different keys, for example many different authors, can push out feed items. The next request loads them again from Hacker News.
- The cap counts entries, not bytes. If the size of an entry is measured, a later ADR can change the value.

## AI involvement

1. The AI found the value and saw that no document gave a reason. The AI asked the owner.
2. The owner stated the reason: the F1 plan. The AI wrote this ADR. The owner accepted it.

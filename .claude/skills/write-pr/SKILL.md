---
name: write-pr
description: Write a pull request title and body for NewsFeed. Use when preparing or creating any PR.
---

# write-pr

One PR covers one issue. Use short sentences and active voice.

## Body, in this order
1. **Title**: imperative, at most 70 characters.
2. **Opening paragraph**: what moves, in 2 or 3 sentences. Add a short list of "Code changes, in short".
3. **## What it does**: bullets, from the point of view of the user.
4. **## What it does not do**: bullets. Name the limits and the follow-up issues.
5. **## How to verify**: numbered steps with exact commands. Each step has an expected result.
6. **## How to deploy**: the command, or "No deploy step".
7. **## Use cases**: a Mermaid sequence diagram when the PR changes a flow. Add a one-line "Layer check".
8. Last line: `Ref #N`.

## Rules
- The commits tell the story of the change: small, atomic, in dependency order.
- An ADR PR holds the ADR and its diagram, and nothing else. A reviewer must approve it. It merges before the code that it governs.
- A UI PR has screenshots at 360 px and 1100 px, and a link to the end-to-end recording.

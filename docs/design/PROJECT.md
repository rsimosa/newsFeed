# NewsFeed: project state

This file tells an agent what the project is, how the work moves, and which decisions have an ADR. The agent reads it at the start of a session. The PR that adds an ADR adds it to the table in this file (see the `write-adr` skill).

## What we build

NewsFeed is a Hacker News reader. It has a C# .NET Core API and an Angular front end.

## Workflow

The owner asks for work. A ticket states the work: one task for each PR. A feature ticket groups the tasks of work that needs more than one PR. When a task changes the structure, its PR changes [architecture.md](architecture.md). When the owner states a trade-off decision, an ADR records it. The `write-ticket`, `write-pr`, `write-design`, and `write-adr` skills hold the steps.

| File                          | Holds                                   | Changes                                  |
| ----------------------------- | --------------------------------------- | ---------------------------------------- |
| `docs/adr/`                   | Trade-off decisions and reasons         | Never after merge. A new ADR supersedes. |
| `docs/design/architecture.md` | Structure, rules, diagrams              | With the code                            |
| `docs/design/PROJECT.md`      | The project, the workflow, the ADR list | When an ADR merges                       |

## ADRs

| ADR                                                  | Decision                               | Status   |
| ---------------------------------------------------- | -------------------------------------- | -------- |
| [0001](../adr/0001-in-memory-cache.md)               | In-memory cache                        | accepted |
| [0002](../adr/0002-hacker-news-lists-not-maxitem.md) | Six lists, not `maxitem.json`          | accepted |
| [0003](../adr/0003-poll-hacker-news.md)              | Poll Hacker News, no streaming         | accepted |
| [0004](../adr/0004-no-firebase-query-options.md)     | Fixed paths, no Firebase query options | accepted |
| [0005](../adr/0005-cache-limit-10000-entries.md)     | Cache limit of 10,000 entries          | accepted |
| [0006](../adr/0006-dotnet-10-lts.md)                 | Stay on .NET 10 (LTS)                  | accepted |
| [0007](../adr/0007-mutation-tests-by-hand.md)        | Mutation tests only by hand            | accepted |
| [0008](../adr/0008-fake-hacker-news-for-e2e.md)      | Fake Hacker News server for e2e        | accepted |
| [0009](../adr/0009-hand-written-mappers.md)          | Hand-written mappers                   | accepted |

## Backlog

The GitHub issues are the backlog. A feature ticket shows its tasks as sub-issues.

# NewsFeed: project state

This file tells an agent what the project is, which ADR was locked last, and what we do now. The agent reads it at the start of a session. The agent updates it in each ADR PR (see the `write-adr` skill).

## What we build

NewsFeed is a Hacker News reader. It has a C# .NET Core API and an Angular front end.

## Workflow

Ideate a topic with the owner. Lock it as an ADR (one decision, one page). Merge the ADR in its own approved PR, together with the change to [architecture.md](architecture.md), which holds the structure and the diagrams. Write the backlog from the ADR and that file. Write the code. The `write-adr` and `write-design` skills hold the steps.

| File                          | Holds                               | Changes                                  |
| ----------------------------- | ----------------------------------- | ---------------------------------------- |
| `docs/adr/`                   | Decisions and reasons               | Never after merge. A new ADR supersedes. |
| `docs/design/architecture.md` | Structure, rules, diagrams          | With the code and the ADRs               |
| `docs/design/PROJECT.md`      | Last ADR, current topic, next steps | At each ADR PR                           |

## ADRs

| ADR | Topic | Status |
| --- | ----- | ------ |

## Now

- Last locked ADR: none.
- In ideation: none.

## Next

- The owner selects the next topic.

# How AI was used

An AI agent (Claude Code) wrote the code. The owner directed all the work. The owner decided every trade-off, reviewed every change, and tested the work by hand. The goal of the project: show the newest Hacker News stories, with search and paging.

The numbers are the counts at the time of writing (2026-12-22). They grow with each commit.

| Number                                     | Count       |
| ------------------------------------------ | ----------- |
| Commits on `main`                          | 590         |
| Issues closed as done / not planned / open | 193 / 2 / 2 |
| Decision records (ADRs)                    | 9           |

## The steps

1. **The idea.** The owner told Google Stitch what the app needs: a news feed view for an API, with filters and sort. The view has comments, votes, authors, pages, and a comment that expands. Stitch made the wireframes from this description.
2. **The first brief.** In the first run, the owner described the technology and the requirements to the agent:
   - Angular Material, pnpm, i18n and accessibility.
   - Components with skeletons, tests, and Playwright end-to-end tests.
   - C#, fuzzy search, rank, filter and sort.
   - Animation rules: ease in and ease out.
3. **The wireframes.** After many parts were done, the owner gave the agent the Stitch wireframes. The agent built the screens to match them.
4. **The direction.** The owner directed the agent. When the owner was not sure, the owner sent the agent to investigate. A ticket recorded the result. The owner set the workflow: a ticket for each task, a set of commits for each ticket, and a decision record only when the owner states a trade-off.
5. **Design before code.** The owner told the agent to write the architecture and the sequence diagrams. The owner also told it to measure the Hacker News API and record the facts. The owner approved or rejected each diagram and each plan in a live review.
6. **The backlog and the build.** The owner described each issue and what must happen. The agent, with the `write-ticket` skill, put the ideas in order. The owner validated each ticket. For each ticket, the owner and the agent decided what must change in each layer: the contract, the interface, the service and the tests. Then the owner told the agent to build the changes by the criteria in the tickets. The agent had to keep to the dependencies of the plan.
7. **The gaps.** The owner asked the agent to compare the app with the Hacker News API README. The agent reported the gaps. The owner chose what to build: the author page, the polls, and the Ask and Show feeds. The owner gave the reason for polling (the free tier).
8. **Parallel work.** The owner told the agent to do independent tasks in parallel, with one branch for each task. The owner tested every branch by hand and reviewed every change.
9. **Small findings.** The owner kept one long-lived "Bug Bucket" issue. Small findings go there and are fixed later. A change of context costs more than a small fix, so the current work does not stop.
10. **Before deployment.** The owner instructed the agent to update the C# packages, to use Node LTS 26.x, and to update the workflows to match. The owner asked the agent to inspect the file structure. Then the owner told the agent to move the files into the chosen folders (`backend` and `webapp`) with `git mv`. The owner also asked for a check of every README claim on a fresh clone. The agent found six wrong claims and fixed them.
11. **The tests.** The owner asked the agent for a summary of the tests. The owner looked for redundant tests, tests that do not check behavior, and flaky tests. The agent then removed the waits on the clock.

## What the owner rejected

| What the agent proposed or built                                                    | The owner's decision                                                                                                          |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| A documentation ticket for the Hacker News API gaps                                 | Rejected.                                                                                                                     |
| User stories as feature files (#9)                                                  | Closed as not planned.                                                                                                        |
| Mutation tests on the changed files, in CI and in the pre-push hook (#220)          | Rejected. The owner runs mutation tests by hand ([ADR 0007](adr/0007-mutation-tests-by-hand.md)).                             |
| The .NET 11 updates                                                                 | Rejected ([ADR 0006](adr/0006-dotnet-10-lts.md)).                                                                             |
| A one-click start (`start.command`, `start.cmd`) and a `pnpm start` in the back end | Rejected. Each side starts with one plain command.                                                                            |
| A `pnpm test` script that calls `pnpm test:unit`                                    | Rejected.                                                                                                                     |
| Tests for the fake Hacker News server                                               | Rejected. A test of a mocked answer has no value for the end-to-end tests ([ADR 0008](adr/0008-fake-hacker-news-for-e2e.md)). |
| A test for the folder tree in the README                                            | Rejected.                                                                                                                     |
| Badges in the README                                                                | Rejected.                                                                                                                     |
| Diagrams and plans from the agent                                                   | The owner approved or rejected each one in a live review.                                                                     |

## Where the owner corrected the agent

- The agent set the status of three ADRs in a follow-up commit. The owner said that an ADR is `accepted` in its own commit, and that a merged ADR is not edited.
- The agent started extra work that the owner did not ask for. The owner told it to answer only what was asked, to work the tickets in order, and to wait for the next instruction. The agent must not be proactive unless the owner asks, and then only for that one answer.
- The agent used an old build for the page pictures. The agent found the cause and noted it.

## Who decided what

The owner made the decisions with a trade-off: the in-memory cache, polling, the 10,000-entry limit, .NET 10 LTS, mutation tests by hand, the fake Hacker News server and hand-written mappers. The reasons are in [`docs/adr`](adr).

---
name: write-ticket
description: Write a GitHub issue for NewsFeed, as a feature ticket that groups tasks or as a task that an agent can build alone. Use when drafting or creating any issue.
---

# write-ticket

A task holds everything that an agent needs to build the work. A feature ticket shows which tasks belong to one feature. Use short sentences, active voice, and one term for each concept.

## Issue types
Set the GitHub issue type on every issue. The type gives the level of the issue in the backlog.

| Type | Use it for | PRs |
|---|---|---|
| Feature | Work that needs more than one PR, for example a screen with many components. It groups its tasks. | None of its own |
| Task | One unit of work that one PR completes. | One |
| Bug | Wrong behavior in merged code. | One |

- If the work needs more than one PR, write a feature ticket. Then write one task for each PR.
- If one PR completes the work, write one task and no feature ticket.
- Add each task to its feature ticket as a sub-issue. The feature ticket then shows its tasks and their progress.
- A task of a feature ticket is a full issue. It has all the sections and its own acceptance criteria.

## Sections of a task or a bug, in this order
1. **Context**: what exists now and why the issue exists. Facts only. Link the feature ticket (when the task has one), the section of `docs/design/architecture.md`, and the issue before it. Link an ADR only when one decides the work.
2. **What to build**: the change, by layer and file or folder. Name the interfaces, endpoints, and components.
3. **Constraints**: rules the work must obey (ADRs, accessibility, i18n, tests).
4. **Out of scope**: what this issue does not do.
5. **Done when**: acceptance criteria. Write each user-visible behavior as a Gherkin scenario. Add one line with the command that proves it.

```gherkin
Scenario: A story has no link
  Given the feed has a story without a url
  When the user opens the list
  Then the title links to the Hacker News page of that story
```

Add a Mermaid sequence diagram when the issue changes a flow between layers.

## Sections of a feature ticket, in this order
1. **Context**: who needs the feature and why.
2. **Result**: what the user can do when all the tasks are done. The tasks name the files and the layers.
3. **Out of scope**: what the feature does not include.
4. **Done when**: Gherkin scenarios for the feature as a whole.

Do not list the tasks in the body. GitHub shows the sub-issues. The owner closes the feature ticket when all its tasks are closed.

## Rules
- Title: imperative, at most 70 characters.
- Add `Follows #N` when the issue needs the code of an earlier issue.
- Refer to issues with `Ref #N`.
- Labels: one kind of work (`type:feature`, `type:adr`, `type:design`, `type:chore`, `type:bug`, `type:docs`), one area (`area:api`, `area:ui`, `area:infra`, `area:docs`), and `triaged` after review. A feature ticket can have more than one area.
- The label gives the kind of work. The issue type gives the level.

## Commands
- Create the issue: `gh issue create --title "<title>" --body-file <file> --label "<labels>"`.
- Set the type: `gh api -X PATCH "repos/{owner}/{repo}/issues/<N>" -f type=Task`.
- Get the id of a task: `gh api "repos/{owner}/{repo}/issues/<N>" --jq .id`. The id is not the issue number.
- Add the task to its feature ticket: `gh api -X POST "repos/{owner}/{repo}/issues/<feature N>/sub_issues" -F sub_issue_id=<id>`.

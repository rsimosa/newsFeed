---
name: write-ticket
description: Write a GitHub issue for NewsFeed as a statement of work that an agent can build alone. Use when drafting or creating any issue.
---

# write-ticket

An issue holds everything that an agent needs to build the work. Use short sentences, active voice, and one term for each concept.

## Sections, in this order
1. **Context**: what exists now and why the issue exists. Facts only. Link the ADR (when one decides the work), the section of `docs/design/architecture.md`, and the issue before it. A bug, a chore, or a small change may have no ADR.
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

## Rules
- Title: imperative, at most 70 characters.
- Add `Follows #N` when the issue depends on an earlier one. Issues run in a line.
- Refer to issues with `Ref #N`.
- Labels: one type (`type:feature`, `type:adr`, `type:design`, `type:chore`, `type:bug`, `type:docs`), one area (`area:api`, `area:ui`, `area:infra`, `area:docs`), and `triaged` after review.
- Create the issue with `gh issue create --body-file`.

---
name: write-adr
description: Ideate a design topic with the owner, lock it as an ADR, and move it through its own PR. Use when the owner starts a new topic, raises an idea, asks to record or change a decision, or asks what comes next in the design.
---

# write-adr

An ADR is a locked decision about one topic, with its reason. It is short. The structure that results from the decisions (folders, projects, rules, diagrams) goes in `docs/design/architecture.md`, which the `write-design` skill owns. The backlog comes from the ADRs and from that file. A reader who never saw the chat must understand why the code is the way it is. Use short sentences, active voice, and one term for each concept.

Read `docs/design/PROJECT.md` first. It names the last locked ADR, the topic in ideation, and the next topics.

## Flow
1. **Ideate.** Work in a draft ADR with `Status: proposed`. Write the owner's words in it, then add your own proposals (folder structure, extra features, risks). Show each proposal as a separate item.
2. **Accept or reject.** The owner accepts, rejects, or changes each item. Record each answer in the draft. Put every rejected item in "AI involvement" with the owner's reason. Never write a reason that the owner did not give.
3. **Ask to lock.** When the topic is covered, say what you understood in a short list. Ask: "Lock this as ADR NNNN?" Ask for the missing facts of the topic first (see "Topics"). "No" means keep iterating. "Yes" locks the content.
4. **Open the PR.** After "yes", set `Status: accepted`. Put the ADR and the files that name it (step 5) in one PR. Add nothing else. A reviewer must approve it before it merges.
5. **Update the index.** In the same PR, update `docs/design/PROJECT.md`, `docs/design/architecture.md` (use `write-design`), `CLAUDE.md` (when it changes a rule), the `docs/design/` diagrams (when it changes a role or a flow), and the `Related:` line.
6. **Write the backlog.** After the PR merges, write the tickets with `write-ticket`. Each ticket cites its ADR and the section of `architecture.md`.
7. **Write code.** Code starts only after its ADR merges. No code that can ship goes in before its ADR.

## Topics
Take the topics in this order. Each ADR may cite only lower numbers.
1. Scope and stack: what the app does, what it does not do, languages, frameworks, UI library, quality goals (mobile first, a11y, i18n, caching, rate limiting, human check).
2. Architecture: runtime versions and the roles (volatility decomposition). The folder structure, service names, and Criteria/Result rules go in `architecture.md` ("Building blocks").
3. Call chains: the ADR records the decision on the flows. The sequence diagrams go in `architecture.md` ("Runtime view"). The owner reviews the diagrams before the lock.
4. One ADR for each later topic (data and cache, resilience, abuse protection, logging, front end, tests, hosting). Ask the questions of that topic only.

## Size
- An ADR is about one page: context, options, decision, consequences, AI involvement. A table of rules, a folder tree, or a list of settings belongs in `architecture.md`. Link to it.
- A decision that needs more than a page is more than one decision. Split it.

## Sections
- Header: `Status`, `Date` (the merge date, YYYY-MM-DD), `Issue` (`#N` or `none`), and `Related` (links) when needed.
- **Context**: facts that force the decision. Numbers, limits, and what exists now.
- **Options**: a table. Give at least two options, each with a reason for and a reason against. Include "do nothing" when it is a real choice.
- **Decision**: one sentence that names the option. Then the reason.
- **Consequences**: what gets easier, what gets harder, what to do next.
- **AI involvement**: an ordered list. Each item: what the AI proposed, what the owner decided (accepted, changed, or rejected), and why.

## Status values
- `proposed`: in ideation.
- `accepted`: locked and approved. The code follows it.
- `postponed`: a good idea, not built now. State the trigger that makes it worth building.
- `superseded by ADR NNNN`: a later ADR replaced it.

## Change an ADR
- A merged ADR is not edited. Write a new ADR that supersedes it, in its own approved PR. Set the old status to `superseded by ADR NNNN`. Typos and links are the only edits that are allowed.
- If code shows that a decision is wrong, stop and tell the owner. Do not change the code or the ADR alone.

## Rules
- One topic for each ADR. Search `docs/adr/` first. If an ADR covers the question, supersede it. Do not add a second one.
- State the reason, not only the choice. Name the rejected options and why they lost.
- An ADR cites only lower-numbered ADRs. An earlier ADR never knows about a later one.
- Name only things that exist or that the ADR decides. Check each backticked name against the code before the lock.
- Link the issue with `Ref #N`. Never write `Closes`, `Fixes`, or `Resolves`.
- No conversation residue: do not write "as we discussed". State the fact.

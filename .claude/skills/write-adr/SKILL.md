---
name: write-adr
description: Record a trade-off decision that the owner states, as a short ADR. Use when the owner says what was selected, what was not selected, and why, or asks to record or change a decision.
---

# write-adr

An ADR records one decision that had a real alternative. It states what we selected, what we did not select, and the reason. It is short, and the project has few ADRs. A reader who never saw the chat must understand why the code is the way it is. Use short sentences, active voice, and one term for each concept.

This statement is an example of a decision that needs an ADR: "We keep the data in an in-memory cache. We did not add Redis, because Redis adds cost and the volume does not need it."

## When to write an ADR
Write an ADR only when all of these are true:
- The owner states the decision, or accepts a decision that you raised.
- A real alternative exists.
- The reason is a trade-off that the code cannot show: cost, volume, time, risk, or complexity.

Do not write an ADR for these:
- A topic or a part of the system (the stack, the folders, the test tools). `docs/design/architecture.md` describes the structure.
- A choice that has no real alternative, or the default of a framework.
- A rule for the work. Rules go in `CLAUDE.md`.
- A fact that the code or a ticket shows.

If you are not sure, do not write an ADR. Ask the owner in one sentence.

## Flow
1. **Get the decision.** The owner states it. If you see a trade-off that has no ADR, tell the owner in one sentence and ask. Do not write an ADR that the owner did not ask for.
2. **Write the ADR.** Use `docs/adr/0000-template.md`. Write the reason that the owner gave. Never write a reason that the owner did not give. If a reason is missing, ask.
3. **Put it in a PR.** If a task implements the decision, the ADR goes in the PR of that task. If no task implements it, write a task for the ADR alone (use `write-ticket`).
4. **Update the index.** In the same PR, add the ADR to the table in `docs/design/PROJECT.md`. If the decision changes the structure, change `docs/design/architecture.md` (use `write-design`).

## Size
- An ADR is about one page: context, options, decision, consequences, AI involvement. A table of rules, a folder tree, or a list of settings belongs in `architecture.md`. Link to it.
- A decision that needs more than a page is more than one decision. Split it.

## Sections
- Header: `Status`, `Date` (the merge date, YYYY-MM-DD), `Issue` (`#N` or `none`), and `Related` (links) when needed.
- **Context**: facts that force the decision. Numbers, limits, and what exists now.
- **Options**: a table. Give at least two options, each with a reason for and a reason against. Include "do nothing" when it is a real choice.
- **Decision**: one sentence that names the option. Then the reason.
- **Consequences**: what gets easier, what gets harder, what to do next.
- **AI involvement**: an ordered list. Each item: what the AI proposed, what the owner decided (accepted, changed, or rejected), and why. If the AI proposed nothing, write `None`.

## Status values
- `proposed`: in an open PR. The owner did not accept it yet.
- `accepted`: the owner accepted it. The code obeys it.
- `postponed`: a good idea, not built now. State the trigger that makes it worth building.
- `superseded by ADR NNNN`: a later ADR replaced it.

## Change an ADR
- A merged ADR is not edited. Write a new ADR that supersedes it. Set the old status to `superseded by ADR NNNN`. Typos and links are the only edits that are allowed.
- If code shows that a decision is wrong, stop and tell the owner. Do not change the code or the ADR alone.

## Rules
- One decision for each ADR. Search `docs/adr/` first. If an ADR covers the question, supersede it. Do not add a second one.
- State the reason, not only the choice. Name the rejected options and why they lost.
- An ADR cites only lower-numbered ADRs. An earlier ADR never knows about a later one.
- Name only things that exist or that the ADR decides. Check each backticked name against the code before you open the PR.
- No conversation residue: do not write "as we discussed". State the fact.

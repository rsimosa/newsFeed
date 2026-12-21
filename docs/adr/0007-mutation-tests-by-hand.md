# ADR 0007: Run the mutation tests only by hand

- Status: accepted
- Date: 2026-12-21
- Issue: #337

## Context

Mutation tests are slow. They ran on the changed files in every pull request and in the pre-push hook. The owner sees the mutation jobs as part of the CI cost problem (#218), and the CI minutes of the owner ran out.
The back end and the front end have their own mutation scripts (`pnpm mutation` in each folder).

## Options

| Option                                         | For                                                                                     | Against                                                   |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Mutation on every pull request                 | A weak test shows before the merge.                                                     | Slow, and it uses CI minutes.                             |
| Mutation on a weekly schedule                  | Regular, with no work for the owner.                                                    | It still uses CI minutes when nobody looks at the result. |
| Only by hand, never on a pull request (chosen) | A pull request runs only the unit and e2e tests. The owner starts mutation when needed. | Nobody sees a weak test unless the owner runs mutation.   |

## Decision

We run the mutation tests only by hand. The reason: the owner wants pull requests to stay on unit and e2e tests, and sees the mutation jobs as part of the CI cost problem.
In CI, the workflow `CI` runs the mutation jobs only when the owner starts it by hand and sets the input `mutation`. The pre-push hook does not run mutation.

## Consequences

- A pull request is faster and costs fewer CI minutes.
- The owner must run `pnpm mutation` before a release, or start the `CI` workflow with the input.
- The mutation threshold still applies to each run: break at 60, low at 80, high at 90.

## AI involvement

1. The owner first suggested a weekly run. Then the owner changed it to a manual start only.
2. The AI wrote the plan in #337, changed the workflow and the hook, and wrote this ADR. The owner accepted them.

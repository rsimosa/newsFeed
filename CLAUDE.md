# NewsFeed

Web app that shows the newest Hacker News stories, with search and paging. Angular front end, C# .NET Core API.

## Read first
- `docs/design/PROJECT.md`: the last locked ADR, the topic in ideation, and what comes next.
- `docs/design/architecture.md`: the projects, folders, data types, rules, and call-chain diagrams. It binds every code change.
- `docs/adr/`: the trade-off decisions and the reasons for them.

## Conventions
- Trunk-based: short branches off `main`, merged by PR. `main` is always ready to release.
- The front end uses pnpm. Never use npm or yarn.
- One issue for each PR: a task or a bug. A feature ticket groups tasks and has no PR of its own. The PR body closes its issue with `Closes #N`.
- A commit is small and builds alone. The subject has at most 72 characters and no final period. The body has one or two sentences that give the reason.
- Comments:
  - Every C# class and method has an XML `<summary>` that states what it is for, in one or two sentences. Add `<param>`, `<returns>`, and `<exception>` only when they say something that the name and the type do not.
  - Every exported TypeScript class, function, and service has a TSDoc summary with the same content.
  - An inline comment gives a reason that the code cannot show: a trade-off, a hidden constraint, or a workaround. It never restates what the code does.
  - Change the comment in the same commit as the code.
- Code style:
  - Use `if` and `else`. Never use the ternary operator in logic. A simple ternary that picks display text in an Angular template is allowed.
  - Records use property syntax with `required` and `init`, and code builds them with object initializers. An initializer with two or more properties has the braces on their own lines and one property on each line.
  - A catch block is never empty without a reason: log the error, handle it, or let it go up.
  - Delete code that cannot run.

## Rules that need no design file
- Never log a client address. Never put a secret in the repository: real keys come from the release pipeline.
- The front end uses pnpm. Where a skill says `npm` or `npx`, use `pnpm` or `pnpm dlx`.
- Skills for Angular work: `angular-new-app` (create the app) and `angular-developer` (build in it).
- Skills for the project process: `write-adr` (a trade-off decision that the owner states), `write-design` (`architecture.md` and the sequence diagrams), `write-ticket` (an issue), and `write-pr` (a pull request). Use them. Do not write these documents by hand.

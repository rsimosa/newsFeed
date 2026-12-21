# NewsFeed: architecture

This file describes how the system is built. It is a living document: it follows the code. When a PR changes the structure, the same PR changes this file. Where a trade-off decision has an ADR in `docs/adr/`, this file links to it. The `write-design` skill holds the rules for this file.

Sections follow the arc42 template (https://docs.arc42.org/home/), reduced to what this app needs.

## Building blocks

### Projects

| Project     | Holds                                                                          | Calls   |
| ----------- | ------------------------------------------------------------------------------ | ------- |
| `Api`       | `Program.cs`, the composition root, and the route `GET /health`                | Nothing |
| `Api.Tests` | The tests of the API over HTTP, with `WebApplicationFactory`                   | `Api`   |
| `Common`    | Enums, constants, DTOs, `CriteriaBase` and the exceptions shared by all layers | Nothing |

## Front end

### Libraries (checked 2026-12-16)

| Package         | Version | Use                                               |
| --------------- | ------- | ------------------------------------------------- |
| `@angular/core` | 22.3    | The framework. Standalone components and signals. |

### Folder structure

| Folder                                     | Content                                                      |
| ------------------------------------------ | ------------------------------------------------------------ |
| `app.ts`, `app.config.ts`, `app.routes.ts` | The shell (the router outlet), the providers, and the routes |

### Names

- `kebab-case` files, `PascalCase` classes, and a TSDoc summary on each exported class, function, and service.
- All commands use pnpm. Never use npm or yarn.

## Crosscutting rules

- Pre-commit: format and lint on staged files. Pre-push: build and tests.
- The report shows totals and each file under 80% lines or 80% branches.
- The front end uses `pnpm test:coverage` (`@vitest/coverage-v8`).
- The back end uses `coverage.runsettings` (coverlet). Test projects, `NewsFeed.Testing` and generated files are not counted. The script merges the files of the test projects and takes the most hits for each line.
- The report does not block a PR. The goal is 80% lines and 80% branches in every file.
- The API serves the built SPA from `wwwroot`.

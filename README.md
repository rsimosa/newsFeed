# NewsFeed

NewsFeed shows the newest Hacker News stories, with search, sort, and paging. The front end is Angular. The back end is a C# .NET API.

## Requirements

| Tool                                              | Version                                                                             | Used for                                        |
| ------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------- |
| [.NET SDK](https://dotnet.microsoft.com/download) | 10.0 or newer (`backend/global.json` pins 10.0.100 and allows a newer feature band) | The API and its tests                           |
| [Node.js](https://nodejs.org)                     | 26 (LTS) or newer                                                                   | The Angular app and the test tools              |
| [pnpm](https://pnpm.io/installation)              | 12.30.1 (`packageManager` in `webapp/package.json`)                                 | All JavaScript commands. Never use npm or yarn. |
| Git                                               | Any recent version                                                                  | The git hooks                                   |

The end-to-end tests also need Chromium for Playwright (install step 5). No database and no Azure account is needed to run the app on your machine.

## Install

1. Clone the repository and open its folder.
2. Install pnpm:
   ```
   npm install -g pnpm@12.30.1
   ```
3. Turn on the git hooks:
   ```
   git config core.hooksPath .githooks
   ```
4. Install the front-end packages:
   ```
   cd webapp && pnpm install
   ```
5. Install the end-to-end test packages and Chromium for Playwright:
   ```
   cd webapp/tests/e2e && pnpm install && pnpm exec playwright install chromium
   ```

## Run

**One click:** open `start.command` (macOS) or `start.cmd` (Windows). Or run `node scripts/start.mjs` in any terminal. The script installs the web packages when they are missing, starts the API and the web app, and opens `https://localhost:4200`. Press Ctrl+C or close the window to stop both.

Or use two terminals:

1. Back end, in `backend`: `pnpm start`. The API listens on `http://localhost:5056`.
2. Front end, in `webapp`: `pnpm start`. Open `https://localhost:4200`. The dev server uses a self-signed certificate, so the browser asks you to accept it. It sends `/api` calls to the back end.

The human check is off by default. To turn it on, set `Session__Required=true` before you start the API.

## Scripts

| Task              | In `backend`            | In `webapp`          |
| ----------------- | ----------------------- | -------------------- |
| Start             | `pnpm start`            | `pnpm start`         |
| Build             | `pnpm build`            | `pnpm build`         |
| Unit tests        | `pnpm test:unit`        | `pnpm test:unit`     |
| Integration tests | `pnpm test:integration` | none                 |
| End-to-end tests  | none                    | `pnpm test:e2e`      |
| Coverage          | `pnpm test:coverage`    | `pnpm test:coverage` |
| Mutation          | `pnpm mutation`         | `pnpm mutation`      |
| Format check      | `pnpm format:check`     | `pnpm format:check`  |

Other tests:

- Back end, all tests: `pnpm test` in `backend`.
- Fake Hacker News server: `pnpm test` in `webapp/tests/fake-hn`.
- Snapshots: `pnpm test` in `webapp/tests/snapshots`. `pnpm snapshots` in `webapp` makes the pictures.
- `pnpm test:e2e` builds the web app when a source file is newer than the build.
- The pre-push hook runs the back-end and front-end unit tests. It does not run mutation tests.

## Mutation

- Back end: run `pnpm mutation` in `backend`.
- Front end: run `pnpm mutation` in `webapp`.
- In CI, mutation runs only when you start the `CI` workflow by hand and set the input `mutation`. A pull request never runs it.

## Repository layout

- `backend`: the C# .NET API, its tests, and the .NET settings and tools.
- `webapp`: the Angular app, its end-to-end tests, the fake Hacker News server, and the snapshot tool.
- `docs`: the design documents and the decision records.
- `scripts`: the start script and the coverage report.
- `start.command`, `start.cmd`: open one of them to start the app.
- `.github`: the CI workflows and the Dependabot settings.
- `.githooks`: the pre-commit and pre-push hooks.

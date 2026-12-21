# NewsFeed

NewsFeed shows the newest Hacker News stories, with search, sort, and paging. The front end is Angular. The back end is a C# .NET API.

## Requirements

| Tool                                              | Version                                                                     | Used for                                        |
| ------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------- |
| [.NET SDK](https://dotnet.microsoft.com/download) | 10.0 or newer (`backend/global.json` pins 10.0.100 and allows a newer feature band) | The API and its tests                           |
| [Node.js](https://nodejs.org)                     | 24 or newer                                                                 | The Angular app and the test tools              |
| [pnpm](https://pnpm.io/installation)              | 12.16.1 (`packageManager` in `webapp/package.json`)                        | All JavaScript commands. Never use npm or yarn. |
| Git                                               | Any recent version                                                          | The git hooks                                   |

The end-to-end tests also need Chromium for Playwright (install step 5). No database and no Azure account is needed to run the app on your machine.

## Install

1. Clone the repository and open its folder.
2. Install pnpm:
   ```
   npm install -g pnpm@12.16.1
   ```
3. Turn on the git hooks:
   ```
   scripts/setup.sh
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

Use two terminals.

1. Back end, from `backend`:
   ```
   dotnet run --project src/Api
   ```
   The API listens on `http://localhost:5056`.
2. Front end, from `webapp`:
   ```
   pnpm start
   ```
   Open `https://localhost:4200`. The dev server uses a self-signed certificate, so the browser asks you to accept it. It sends `/api` calls to the back end.

The human check is off by default. To turn it on, set `Session__Required=true` before you start the API.

## Test

- Back end, unit tests: run `dotnet test tests/unit.slnf` in `backend`. These tests do not start the real app. The pre-push hook runs this command.
- Back end, integration tests: run `dotnet test tests/Api.IntegrationTests` in `backend`. These tests start the real app.
- Front end: run `pnpm test` in `webapp`.
- End to end: run `pnpm test` in `webapp/tests/e2e`. The run builds the web app when a source file is newer than the build.
- Fake Hacker News server: run `pnpm test` in `webapp/tests/fake-hn`.
- Snapshots: run `pnpm test` in `webapp/tests/snapshots`.

## Coverage

- Front end: run `pnpm test:coverage` in `webapp`.
- Back end: run `dotnet test NewsFeed.sln --settings coverage.runsettings --collect:"XPlat Code Coverage"` in `backend`.

## Mutation

- Back end: run `scripts/mutation-dotnet.sh` in `backend`.
- Front end: run `pnpm mutation` in `webapp`.
- In CI, mutation runs only when you start the `CI` workflow by hand and set the input `mutation`. A pull request never runs it.

## Repository layout

- `backend`: the C# .NET API, its tests, and the .NET settings and tools.
- `webapp`: the Angular app, its end-to-end tests, the fake Hacker News server, and the snapshot tool.
- `docs`: the design documents and the decision records.
- `scripts`: the helper scripts for the hooks and the coverage report.
- `.github`: the CI workflows and the Dependabot settings.
- `.githooks`: the pre-commit and pre-push hooks.

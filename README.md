# NewsFeed

NewsFeed shows the newest Hacker News stories, with search, sort, and paging. The front end is Angular. The back end is a C# .NET API.

## Requirements

| Tool                                              | Version                                                                                                        | Used for                                        |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| [.NET SDK](https://dotnet.microsoft.com/download) | SDK 10.0.100 or a later 10.0 feature band (`backend/global.json`, `rollForward: latestFeature`)                | The API and its tests                           |
| [Node.js](https://nodejs.org)                     | 26 (LTS) is what CI uses. The `engines` fields allow 22 or newer (22.18 for the snapshot tool).                | The Angular app and the test tools              |
| [pnpm](https://pnpm.io/installation)              | 12 or newer. The `packageManager` field in `webapp/package.json` makes pnpm use 12.30.1 inside the repository. | All JavaScript commands. Never use npm or yarn. |
| Git                                               | Any recent version                                                                                             | The git hooks                                   |

The end-to-end tests also need Chromium for Playwright (install step 6). No database and no Azure account is needed to run the app on your machine.

## Install

1. Install the .NET SDK and Node.js (see Requirements). Node.js includes npm.
2. Clone the repository and open its folder.
3. Install pnpm with npm. Inside the repository, pnpm switches to the version in `packageManager` by itself:
   ```
   npm install -g pnpm
   ```
4. Turn on the git hooks:
   ```
   git config core.hooksPath .githooks
   ```
5. Install the front-end packages. Run this in `webapp`, not in the repository root: the root has no `package.json`.
   ```
   cd webapp && pnpm install
   ```
6. Install the end-to-end test packages and Chromium for Playwright:
   ```
   cd webapp/tests/e2e && pnpm install && pnpm exec playwright install chromium
   ```

## Run

Use two terminals.

1. Back end: go to `backend` and run `dotnet run --project src/Api`. The API listens on `http://localhost:5056`.
2. Front end: go to `webapp` and run `pnpm start`. Open `https://localhost:4200`. The dev server uses a self-signed certificate, so the browser asks you to accept it. It sends `/api` calls to the back end.

The human check is off by default. To turn it on, set `Session__Required=true`, `Session__SigningKey` (at least 32 characters), `HumanVerification__SiteKey` and `HumanVerification__SecretKey` before you start the API. With `Session__Required=true` and no keys, the API does not start.

## Commands

Back end, in `backend`:

| Task              | Command                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------ |
| Build             | `dotnet build NewsFeed.sln`                                                                |
| All tests         | `dotnet test NewsFeed.sln`                                                                 |
| Unit tests        | `dotnet test tests/unit.slnf`                                                              |
| Integration tests | `dotnet test tests/Api.IntegrationTests`                                                   |
| Coverage          | `dotnet test NewsFeed.sln --settings coverage.runsettings --collect:"XPlat Code Coverage"` |
| Mutation          | `node scripts/mutation-dotnet.mjs`                                                         |
| Format check      | `dotnet format NewsFeed.sln --verify-no-changes`                                           |

Front end, in `webapp`:

| Task                  | Command                                                                            |
| --------------------- | ---------------------------------------------------------------------------------- |
| Start                 | `pnpm start`                                                                       |
| Build                 | `pnpm build`                                                                       |
| Unit tests            | `pnpm test:unit`                                                                   |
| End-to-end tests      | `pnpm test:e2e`                                                                    |
| Coverage              | `pnpm test:coverage`                                                               |
| Mutation              | `pnpm mutation`                                                                    |
| Pictures of the pages | `pnpm snapshots --stale` (stale pages) or `--all`; `--check` lists the stale pages |
| Format check          | `pnpm format:check`                                                                |

Other tests:

- Snapshots tool: `pnpm test` in `webapp/tests/snapshots`.
- `pnpm test:e2e` builds the web app when a source file is newer than the build. It also starts the fake Hacker News server and the API, and stops them when the run ends.
- The pre-push hook runs the back-end and front-end unit tests. It does not run mutation tests.

## Mutation

- Back end: run `node scripts/mutation-dotnet.mjs` in `backend`.
- Front end: run `pnpm mutation` in `webapp`.
- In CI, mutation runs only when you start the `CI` workflow by hand and set the input `mutation`. A pull request never runs it.

## Repository layout

- `backend`: the C# .NET API, its tests, and the .NET settings and tools.
- `webapp`: the Angular app, its end-to-end tests, the fake Hacker News server, and the snapshot tool.
- `docs`: the design documents and the decision records. The sequence diagrams are Mermaid, and GitHub shows them. The wireframes (`docs/design/wireframes.excalidraw`) need the Excalidraw extension in VS Code.
- `scripts`: the coverage report.
- `.github`: the CI workflows and the Dependabot settings.
- `.githooks`: the pre-commit and pre-push hooks.

### Front end: `webapp`

A spec sits next to the file that it tests (`name.ts` and `name.spec.ts`). The tree lists the folders and names the files by group.

```
webapp/
├─ angular.json  eslint.config.js  package.json  proxy.conf.json
├─ stryker.config.mjs  tsconfig.json  tsconfig.app.json  tsconfig.spec.json
├─ public/                      icons, favicon, logo image, robots.txt
├─ scripts/                     generate-tokens.ts  theme-tokens.ts  generate-logo-heat.mjs
│                               preload-fonts.mjs  mutation.mjs
├─ src/
│  ├─ index.html  main.ts  styles.scss  theme-tokens.scss
│  └─ app/
│     ├─ app.ts  app.config.ts  app.routes.ts
│     ├─ core/                  code that every screen needs
│     │  ├─ http/               api-client  api-config  api-error
│     │  ├─ human-check/        human-check  human-check.interceptor
│     │  ├─ i18n/               language.service  transloco-bundled-loader  en.json  es.json
│     │  └─ stored-value  theme.service  theme-contrast.spec
│     ├─ features/
│     │  ├─ stories/            the list page and everything that draws a story
│     │  │  ├─ stories.ts       the page
│     │  │  ├─ components/      story-table  story-table-skeleton  story-title  story-actions
│     │  │  │                   story-comments  poll-results  feed-chips  sort-select
│     │  │  │                   empty-state  error-state
│     │  │  └─ data/            stories.store  stories-api-client  stories-query  stories.models
│     │  │                      saved.store  saved-list  saved-view  poll-shares  updated-time
│     │  └─ authors/            the author page
│     │     ├─ author-page.ts
│     │     └─ data/            author.store  authors-api-client  author-query  author.models
│     ├─ shared/                parts that no feature owns
│     │  ├─ language-switch/  loading-screen/  search-field/  segmented/  select/
│     │  ├─ pager/              pager  page-window
│     │  ├─ theme-toggle/  toast/
│     │  └─ format-relative-time  linkify
│     └─ testing/               fake-storage  transloco-testing  node-fs.d.ts
└─ tests/
   ├─ e2e/                      Playwright: specs/ (one file for each feature), smoke/, fixtures
   ├─ fake-hn/                  the fake Hacker News server that e2e and the snapshots use
   └─ snapshots/                the tool that makes the page pictures in docs/screens
```

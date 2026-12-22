# ADR 0008: Test with a fake Hacker News server, not a switch in the app

- Status: accepted
- Date: 2026-12-22
- Issue: #359

## Context

The end-to-end tests run a real browser, the real Angular app and the real C# API. The API calls Hacker News over HTTP. The real Hacker News changes all the time, and a test cannot make it slow or make it fail.
`webapp/tests/fake-hn/server.mjs` is a small Node server that answers the Hacker News routes with fixed data. `playwright.config.ts` starts it and the API with `webServer`, and stops them when the run ends. The snapshot tool uses the same server.
The fake can drift from the real service.

## Options

| Option                                             | For                                                                                             | Against                                                                         |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| A fake server in its own process (chosen)          | The app has no test-only code. The tests run the real chain. Data, delays and errors are fixed. | The fake can drift from the real service.                                       |
| A switch in the app: "if local, return fixed data" | No second server.                                                                               | Test-only branches in the production code. The tests skip the real HTTP client. |
| The real Hacker News                               | No drift.                                                                                       | Changing data, no forced delay or error, and a failure when the network fails.  |

## Decision

We test with a fake Hacker News server in its own process. The reason: the owner does not want an "if local" branch in the app, and accepts that the fake can drift.

## Consequences

- The production code has no test-only branch.
- The server has no tests of its own. A wrong fake makes the e2e tests fail.
- The `@smoke` tests (`E2E_BASE_URL`) run against a deployed site with real data. They are the check against drift.
- A change in the Hacker News API needs a change in the fake server.

## AI involvement

1. The owner asked why the fake server exists and not a mock. The AI explained that an e2e test needs the real chain, so only Hacker News can be replaced, and that a mock lives inside one process.
2. The owner decided to keep the fake server, to give it no tests, and to record the decision with its drift risk. The AI wrote this ADR. The owner accepted it.

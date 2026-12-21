# ADR 0006: Stay on .NET 10 (LTS), not .NET 11

- Status: accepted
- Date: 2026-12-21
- Issue: #347

## Context

The projects target `net10.0`, and `backend/global.json` pins SDK 10.0.100. .NET 10 is a long-term-support (LTS) release.
NuGet offers 11.x versions of `Microsoft.AspNetCore.*` and `Microsoft.Extensions.*`. With the 11.x version of `Microsoft.AspNetCore.OpenApi`, the API project does not compile on `net10.0`.
Dependabot opened pull requests for these 11.x versions (#346).

## Options

| Option                   | For                                                            | Against                                                                                                          |
| ------------------------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Move to .NET 11          | The newest packages, and no Dependabot pull requests for them. | A new release that is not LTS. The move changes the SDK, the target and `linuxFxVersion` in `deploy/main.bicep`. |
| Stay on .NET 10 (chosen) | LTS. The code and the packages already work together.          | The 11.x packages wait. Dependabot must ignore them.                                                             |

## Decision

We stay on .NET 10 (LTS). The reason: the owner judges LTS enough and does not want to move to 11 yet. The owner also wants to test the app on Windows first.

## Consequences

- `dependabot.yml` ignores the major versions of `Microsoft.AspNetCore.*` and `Microsoft.Extensions.*`.
- Minor and patch updates of the 10.x packages still arrive.
- A later ADR supersedes this one when the owner moves to a newer .NET release.

## AI involvement

1. The AI tried the 11.x packages on `net10.0`. The `Microsoft.Extensions.*` packages built, and `Microsoft.AspNetCore.OpenApi` did not.
2. The owner decided to stay on LTS and did not want 11. The AI wrote this ADR and the Dependabot rule. The owner accepted both.

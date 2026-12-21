# NewsFeed: architecture

This file describes how the system is built. It is a living document: it follows the code. When a PR changes the structure, the same PR changes this file. Where a trade-off decision has an ADR in `docs/adr/`, this file links to it. The `write-design` skill holds the rules for this file.

Sections follow the arc42 template (https://docs.arc42.org/home/), reduced to what this app needs.

## Building blocks

### Projects

| Project     | Holds                                                           | Calls   |
| ----------- | --------------------------------------------------------------- | ------- |
| `Api`       | `Program.cs`, the composition root, and the route `GET /health` | Nothing |
| `Api.Tests` | The tests of the API over HTTP, with `WebApplicationFactory`    | `Api`   |

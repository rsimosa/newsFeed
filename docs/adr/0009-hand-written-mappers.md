# ADR 0009: Write the mappers by hand, not with AutoMapper

- Status: accepted
- Date: 2026-12-22
- Issue: #365

## Context

The API maps between types in three places. `StoriesMapper` and `AuthorsMapper` (in `backend/src/Api/Mapping`) turn requests into queries and results into responses. `Mapper` (in `backend/src/Accessors/Stories/Service`) turns Hacker News items into stories. Each mapper is a static class. The app is small, and each map has few fields.

## Options

| Option                                 | For                                                         | Against                                                              |
| -------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------- |
| Static mapper classes by hand (chosen) | No dependency. Each map is plain code that a test can read. | A new field needs an edit in the mapper.                             |
| AutoMapper                             | Maps by convention, so there is less code for large models. | It needs a license. It adds a dependency for a small number of maps. |
| Another mapping library                | The same saving as AutoMapper.                              | It adds a dependency for a small number of maps.                     |

## Decision

We write the mappers by hand in static classes. The reason: for this size, a library saves little boilerplate, and AutoMapper needs a license.

## Consequences

Each map is plain code. A reader finds it with a search. Each new field needs a change in the mapper, and a test covers it.

## AI involvement

- Proposed by AI: Nothing. The owner stated the decision and the reason.
- Decision (accepted, changed, or rejected): accepted.
- Reason: the AI only wrote the record.

# NewsFeed: architecture

This file describes how the system is built. It is a living document: it follows the code. When a PR changes the structure, the same PR changes this file. Where a trade-off decision has an ADR in `docs/adr/`, this file links to it. The `write-design` skill holds the rules for this file.

Sections follow the arc42 template (https://docs.arc42.org/home/), reduced to what this app needs.

## Building blocks

### Projects

| Project                | Holds                                                                                | Calls                                |
| ---------------------- | ------------------------------------------------------------------------------------ | ------------------------------------ |
| `Api`                  | `Program.cs`, the composition root, and the route `GET /health`                      | `Managers`, `Accessors`, `Utilities` |
| `Api.Tests`            | The tests of the API over HTTP, with a fake stories accessor                         | `Api`                                |
| `Api.IntegrationTests` | The tests that start the real app, with `WebApplicationFactory`                      | `Api`                                |
| `Managers`             | `FeedManager`, and `Extensions` (`AddManagers`)                                      | `Accessors`                          |
| `Accessors`            | `Stories` (`StoriesAccessor`), `HackerNewsClient`, and `Extensions` (`AddAccessors`) | `Utilities`                          |
| `Utilities`            | `Log`, `Cache`, `HttpClient`, and `Extensions` (`AddUtilities`, `AddJsonHttpClient`) | Nothing                              |
| `Testing`              | The test helpers and fakes that the test projects share (in `Helpers`)               | `Common`                             |
| `Common`               | Enums, constants, DTOs, `CriteriaBase` and the exceptions shared by all layers       | Nothing                              |

### Layers and volatility

The back end splits into layers by what changes. This is volatility-based decomposition (VBD), the method of [IDesign](https://www.idesign.net/) and Juval Löwy. The usual way to split a system is by function: one part for each thing the system does. VBD splits by volatility instead. The designer finds the parts that are likely to change, and puts each one inside one building block. A change then stays inside its block and does not spread to the others. A layer calls only the layer below it.

| Layer       | What it isolates                                                                                            | Changes when                           |
| ----------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `Api`       | The HTTP surface: routes, headers, the human session, the rate limit                                        | The contract with the browser changes  |
| `Managers`  | The steps of a use case: check the input, then call the accessor                                            | A use case changes                     |
| `Accessors` | The source of the data and its shape: the Hacker News API, the mapping to `Story`, the cache keys and times | The source or its answers change       |
| `Utilities` | The tools that every layer shares: cache, log, HTTP client. They hold no business rule                      | Rarely                                 |
| `Common`    | The types that cross layers: DTOs, enums, exceptions, `CriteriaBase`                                        | A type that several layers use changes |

Each service has an `Interface` project (the contract and its criteria and results), a `Service` project (the code), and a `Tests` project. A layer with an `Extensions` project registers itself and the layer below it (`AddManagers`, `AddAccessors`, `AddUtilities`).

### HTTP clients

`IHttpClient` is the contract. `JsonHttpClient` is its only implementation. It sends the GET or POST, reads the JSON, stops an answer that is larger than `MaxBytes`, and turns a failed status into an exception. `HackerNewsHttpClient` and `TurnstileVerifier` do not implement `IHttpClient`. Each one takes a keyed `IHttpClient` and adds what is specific to its service: the paths, the request type and the answer type. The keyed client is built by `AddJsonHttpClient`, with its base address and its retry rules.

### Interfaces

| Interface          | Project   | Implemented by      |
| ------------------ | --------- | ------------------- |
| `IFeedManager`     | Managers  | `FeedManager`       |
| `IStoriesAccessor` | Accessors | `StoriesAccessor`   |
| `IHttpClient`      | Utilities | `JsonHttpClient`    |
| `ICacheUtility`    | Utilities | `CacheUtility`      |
| `ILog<T>`          | Utilities | `Log<T>`            |
| `IHumanVerifier`   | Api       | `TurnstileVerifier` |

### Controllers

`StoriesController` in `Api` has the route `api/v1/stories` and takes `IFeedManager`. It maps and calls. It holds no rule and never calls an accessor.

| Route                               | Calls                                           | Answer                                      |
| ----------------------------------- | ----------------------------------------------- | ------------------------------------------- |
| `GET /api/v1/stories`               | `StoriesMapper.ToQuery`, then `GetStoriesAsync` | 200 with `StoriesMapper.ToResponse`         |
| `GET /api/v1/stories/{id}/comments` | `GetCommentsAsync` with the `long` id           | 200 with `StoriesMapper.ToCommentsResponse` |

Each route passes the request cancellation token in the criteria. The exception handlers turn an error from the manager into a problem details answer.

`AuthorsController` in `Api` has the route `api/v1/authors` and takes `IFeedManager`. It maps and calls. It holds no rule, it never calls an accessor, and it adds no check: only `FeedManager` validates.

| Route                              | Calls                                                                      | Answer                                                                               |
| ---------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GET /api/v1/authors/{id}`         | `GetAuthorAsync` with the `string` id                                      | 200 with `AuthorsMapper.ToResponse` (`AuthorResponse`), 404 when the profile is null |
| `GET /api/v1/authors/{id}/stories` | `AuthorsMapper.ToQuery`, then `GetAuthorStoriesAsync` with the `string` id | 200 with `StoriesMapper.ToResponse` (`StoriesResponse`), 404 when the page is null   |

- A null profile or a null page gives `Problem(statusCode: 404, title: "The author is not known.")`. It is a mapping of a null result, not a rule. The 404 answer has no `ETag` and no cache headers.
- `AuthorStoriesRequest` takes `page`, `pageSize` and `search` only. `AuthorsMapper.ToQuery` sets `Feed` `Top`, `Sort` `Rank`, `Trending` false and `OnlyWithLink` false. The accessor ignores these four values.
- Each route lists `ProducesResponseType` for 200, 304, 400 (`ValidationProblemDetails`), 404, 403, 500 and 503 (`ProblemDetails`, `application/problem+json`).

### Response types

`StoryResponse` has `Type` (a `StoryType`, sent as its name) and `Poll`. `Poll` is a `PollResponse` with `Options` and `OptionCount`, or null when the item is not a poll. Each `PollOptionResponse` has `Id`, `Text`, and `Votes`. `StoriesMapper` does not send `Poll.OptionIds`.

### Component layout

Each manager, accessor, and utility is one folder named for the component, for example `Accessors/Stories`:

- `Interface` holds the `.csproj` and `I<Component>.cs` only.
- `Contracts` holds the criteria and results of the component, one type for each file. The Interface project compiles this folder, so a caller references only the Interface project.
- `Service` holds the `.csproj`. The base file `<Class>.cs` has the constructor, the fields, and only the helpers that two or more operations share. `Handlers` has one partial file for each interface method, named `<Class>.<Operation>.cs`. A helper that one operation uses stays in that file. Other classes (options, mapper, rules) sit at the root or in a named folder.

### Data types

- Inside the app, every service operation takes one **criteria** object and returns one **result** record. A criteria class inherits `CriteriaBase`, which carries the `CancellationToken`, so a method has no token parameter.
- At an edge (the browser), the types are named **Request** and **Response**: `StoriesRequest`.
- Each layer has its own criteria and result types. A private helper takes plain parameters.

| Role     | Criteria                                                                                                         | Result                                                                                                   |
| -------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Manager  | `GetStoriesCriteria`, `GetCommentsCriteria`, `GetAuthorCriteria`, `GetAuthorStoriesCriteria`                     | `GetStoriesResult`, `GetCommentsResult`, `GetAuthorResult`, `GetAuthorStoriesResult`                     |
| Accessor | `GetFeedStoriesCriteria`, `GetStoryCommentsCriteria`, `GetAuthorProfileCriteria`, `GetAuthorStoriesPageCriteria` | `GetFeedStoriesResult`, `GetStoryCommentsResult`, `GetAuthorProfileResult`, `GetAuthorStoriesPageResult` |

### OpenAPI document

The code generates the OpenAPI document of version 1 with `AddOpenApi("v1")`. `MapOpenApi` serves it at `GET /openapi/v1.json`. No hand-written copy exists, so the document follows the controller.

- `StoriesController` joins the group `v1` with `ApiExplorerSettings(GroupName = "v1")`.
- Each route declares its answers with `ProducesResponseType`: 200 with the response type, 400 as `ValidationProblemDetails`, and 403, 500 and 503 as `ProblemDetails`. `GET /api/v1/stories` also declares 304. The errors use the content type `application/problem+json`.
- An unknown path under `/openapi` answers 404. The fallback of the web app never answers it.

### HTTP client

`IHttpClient` in `Utilities` has `GetAsync<T>` and `PostAsync<T>`. Both return `T?`. `JsonHttpClient` implements it, with one keyed instance for each web service. `AddJsonHttpClient` registers the named `HttpClient` and the keyed `IHttpClient`. The caller gives the key and the base address.

- `HttpGetRequest` has `Path` and `MaxBytes`. `HttpPostRequest` has `Path`, `Body`, and `MaxBytes`. Both derive from `RequestBase`.
- The client reads the headers first, then the body up to `MaxBytes`, and parses the JSON. The JSON value `null` gives null.
- A status code that is not a success gives a warning with the status code and an `HttpRequestException`. The log never holds a body or a client address.
- A body that is too large, is not valid JSON, or cannot be read gives a `NewsFeedException`. A canceled call throws the cancel exception.
- The primary handler follows no redirect and closes pooled connections after 2 minutes.

### Hacker News client

`HackerNewsHttpClient` in `Accessors/HackerNewsClient` is the only class that knows the paths of the Hacker News API. It has no interface of its own, because `IHttpClient` names the behavior that every client has. The project has the folders `Contracts`, `HttpClient`, and `Tests`.

- `GetIdsAsync` reads a story list from the path that the caller gives. `GetItemAsync` reads `item/<id>.json`. `GetUserAsync` reads `user/<id>.json` and escapes the id with `Uri.EscapeDataString`. `GetUpdatesAsync` reads `updates.json`. Each call takes the largest answer in bytes and a cancellation token.
- The contracts are `HnItemResponse`, `HnUserResponse` and `HnUpdatesResponse`. A list is a bare `long[]`.
- `HackerNewsHttpClient.ClientName` is the key of the keyed `IHttpClient` that the class uses.
- `HackerNewsOptions` binds the section `HackerNews`. The key `HackerNews:BaseUrl` must be an absolute HTTPS address that ends with a slash. HTTP is allowed only for a loopback host. A wrong address stops the app at the start.
- `AddAccessors` registers the options, the keyed client, and `HackerNewsHttpClient`.

### Human session middleware

`HumanSessionMiddleware` in `Api` handles `GET` and `POST /api/v1/session`. The path match ignores the case and a final slash. It passes every request that is not for the session, the stories or the authors to the next step. The guard covers `/api/v1/stories` and `/api/v1/authors`. `UseHumanSession` adds it after `UseApi` and before `MapApi`.

- The answer to `GET` is a `SessionResponse` as JSON with `Cache-Control: no-store`. `Required` is the setting `Session:Required`. `SiteKey` and `ScriptUrl` come from `HumanVerification` when `Required` is true, and are empty when it is false. `Active` is true when no session is required or the cookie is valid. The web app reads it to learn whether a human check is required.
- The endpoint is public. It holds no secret. `GET` sets no cookie.
- `POST` reads a `SessionRequest` with `ChallengeToken`. A body that is not JSON, has no JSON content type, or is empty gives 400 problem details, with no call to the verification service.
- When `Required` is true, `POST` gives the token and the client address to `IHumanVerifier.VerifyAsync`. A token that does not pass gives 403 problem details and no cookie. A token that passes gives 204 and a cookie from `SessionCookie.Open`.
- When `Required` is false, `POST` gives 204, sets no cookie, and does not call the verification service.
- A `NewsFeedException` from the verifier gives 503 with `Retry-After: 5`, through `NewsFeedExceptionHandler`.
- A method other than `GET` and `POST` gives 405 with `Allow: GET, POST`.

### Session cookie

`SessionCookie` in `Api` has `Open`, `IsValid`, and `Renew`. `AddHumanSession` registers it as a singleton, with `SessionPolicyOptions`. `Program.cs` calls `AddHumanSession`.

- The cookie `nf_session` holds the issue time, the expiry time, and an HMAC-SHA256 of both. The key is `Session:SigningKey`. The cookie is `HttpOnly` and `SameSite=Strict`, has `Path=/api`, and has `Secure` on HTTPS. `Max-Age` is the time that is left.
- `IsValid` is true when `Required` is false, or when the cookie has a correct signature and has not expired. A broken cookie gives false and never throws.
- `Renew` sets a new cookie when `Required` is true, the cookie is valid, and less than half of `Lifetime` is left. When the new expiry is not later than the current expiry, `Renew` sets no cookie. The new expiry is the earlier of now plus `Lifetime` and the issue time plus `AbsoluteLifetime`.
- The section `Session` has `Required` (false by default), `Lifetime` (24 hours by default), `AbsoluteLifetime` (7 days by default), and `SigningKey`.
- `Lifetime` must be above zero. `AbsoluteLifetime` must be above `Lifetime`. `SigningKey` must have at least 32 characters when `Required` is true. The app does not start when a setting is not valid.
- When `Required` is false and `SigningKey` is empty, the app makes a random key at start.
- Every instance needs the same `SigningKey`. A new key ends all sessions.

### Human verification

`IHumanVerifier` in `Api` has `VerifyAsync(VerifyHumanCriteria)` and returns a `bool`. The interface hides which service makes the challenge. `TurnstileVerifier` implements it for Cloudflare Turnstile. `AddHumanVerification` registers it as a singleton.

- `VerifyHumanCriteria` derives from `CriteriaBase` and has `ChallengeToken` and `RemoteIp`. `TurnstileRequest` and `TurnstileResponse` are the body of `siteverify` and its answer.
- `TurnstileVerifier` posts the request with the keyed `IHttpClient` named `Turnstile`. It does not retry the POST. It sends `remoteip` only when the address is known.
- A token that is null, empty, only white space, or longer than 2048 characters gives `false` with no call to the service. A token that the service refuses gives `false`.
- A service that does not answer, or answers with an empty body, gives a `NewsFeedException`. It never counts as a pass. A cancel by the caller stays a cancel.
- The section `HumanVerification` has `SiteKey`, `SecretKey`, `VerifyUrl`, and `ScriptUrl`. `VerifyUrl` is an absolute https address that ends with a slash. Plain http is allowed for a loopback host only. `ScriptUrl` is an absolute https address.
- `SiteKey` and `SecretKey` are required only when `Session:Required` is true. The repository holds no key. The app does not start when a setting is not valid.
- The log never holds a client address or a key.

### Paging

`StoriesRequest` has `Page` (query parameter `page`, default 1) and `PageSize` (query parameter `pageSize`, default `StoriesLimits.DefaultPageSize`). `StoriesMapper.ToQuery` copies both into `StoriesQuery`. `StoriesMapper.ToResponse` copies `Total`, `Page`, `PageSize`, and `PageCount` of the page into `StoriesResponse`.

- The route `GET /api/v1/authors/{id}/stories` takes `page`, `pageSize` and `search` with the same names, defaults and limits. `FeedManager` checks the id (`ValidateAuthorId`: 1 to `StoriesLimits.MaxAuthorIdLength` (15) characters from `[A-Za-z0-9_-]`, a `[GeneratedRegex]` anchored with `\z`, case kept, no `IgnoreCase`) first, then the query with the same `Validate` as the stories route. The error key of the id is `id`.
- Every limit comes from `StoriesLimits`. No other file repeats a number.
- Only `FeedManager` validates. It rejects a page outside 1 to `StoriesLimits.MaxPage` and a page size outside 1 to `StoriesLimits.MaxPageSize`. It throws one `RequestNotValidException` that names every wrong field, before the accessor runs. The controller adds no check.
- `StoriesQueryRules.GetPage(snapshot, query)` is an internal static method of `Accessors/Stories`. It skips the stories of the earlier pages and takes one page. Only one page leaves the accessor.
- A page after the last page has no stories and keeps the total. `PageCount` is 0 when no story matches.

### Trending

`StoriesRequest` has `Trending` (query parameter `trending`, default false). `StoriesMapper.ToQuery` copies it into `StoriesQuery`. A text that is not a boolean gives 400.

- `StoriesQueryRules.FindTrendingIds(snapshot)` is a private static method of `Accessors/Stories`. It divides the points of each story by its age in hours. The age counts from the snapshot time, with 1 hour as the minimum. The request time plays no part, so a cached snapshot gives the same answer.
- The top 10 percent of the snapshot, rounded up, set the threshold rate. A story is trending when it has at least 10 points and a rate at or above the threshold. Equal rates are all trending. An empty snapshot has no trending story.
- `GetPage` finds the ids on the whole snapshot. When `query.Trending` is true, it keeps only those stories, before the paging. It sets `IsTrending` on each story of the page. A story has the same flag on every page and every query.

### Sort and link filter

`StoriesRequest` has `Sort` (query parameter `sort`, type `StoriesSort`, default `Rank`) and `HasLink` (query parameter `hasLink`, default false). `StoriesMapper.ToQuery` copies `Sort` into `StoriesQuery.Sort` and `HasLink` into `StoriesQuery.OnlyWithLink`. A text that is not a value gives 400.

- `FeedManager` rejects a number that `StoriesSort` does not define. The error names the field `sort`.
- `StoriesQueryRules.Order` is a private static method of `Accessors/Stories`. `Rank` keeps the feed order. `Newest` and `Oldest` order by the story time. `Points` and `Comments` order from the largest number. A tie keeps the feed order, so the sort is stable and the rank of a story does not change.
- `GetPage` runs the type filter, then the trending filter, then the link filter, then the search, then the sort, then the paging. When `query.OnlyWithLink` is true, the link filter keeps the stories that have a url.

### Type filter

`StoriesRequest` has `Type` (query parameter `type`, type `StoryType?`, default null). `StoriesMapper.ToQuery` copies it into `StoriesQuery.Type`. Null keeps every type. A text that is not a name gives 400.

- `FeedManager` is the only place that validates. It rejects a number that `StoryType` does not define. The error names the field `type`.
- `GetPage` runs the type filter first. The order is: type, trending, link, search, sort, paging.
- The filter runs on the snapshot of the selected feed. Hacker News has no list of polls (ADR 0002), so `type=Poll` gives only the polls that the feed holds. The result can be empty.
- `FindTrendingIds` still runs on the whole snapshot. The trending flag of a story does not change with `type`.
- Polls have no url, so `type=Poll&hasLink=true` gives an empty page. `Total` and `PageCount` are 0.
- `Total` and `PageCount` count only the kept stories. The ETag hashes the query string, so `type` has its own tag.

### Search

`StoriesRequest` has `Search` (query parameter `search`, default null). `StoriesMapper.ToQuery` copies it into `StoriesQuery.Search`.

- `FeedManager` rejects a text of more than `StoriesLimits.MaxSearchLength` (100) characters. The error names the field `search`.
- `StoriesQueryRules.Search` trims the text. An empty text keeps all stories. `GetPage` runs the search after the type, trending and link filters, and before the paging.
- The search reads the title and the link only. It does not read the story text or the poll options.
- The exact group holds the stories whose title or link contains the text, ignoring case. The domain is part of the link.
- The fuzzy group holds the other stories where every word of the text matches a title word. A word matches when a title word contains it or has an edit distance to it of at most 2 for 8 or more characters, 1 for 4 to 7 characters, and 0 for fewer.
- The fuzzy group is skipped when the exact group fills a page or the text has more than 30 characters. A title word is cut to the length that the distance needs before the comparison, so a search of 500 stories stays fast.
- The result is the exact group and then the fuzzy group, each in the chosen sort order. `Total` counts both groups.

## Data and cache

### The cache

- All callers of one key share one fetch. A caller that stops waiting does not stop the fetch for the others.
- When the fetch fails and an old value is kept, the cache returns the old value with `IsStale` true and logs a warning. An old value stays for one hour after it goes stale.
- A failed load is not stored. A key with no kept value throws.
- The cache holds at most `Cache:MaxEntries` entries. The value must be above 0, or the app does not start. When the cache is full, it removes the entries that expire first and logs a warning at most once a minute.
- The cache logs each hit.

### The top feed snapshot

| Key            | Fresh for                  | Content                                          |
| -------------- | -------------------------- | ------------------------------------------------ |
| `feed:{feed}`  | `Stories:FreshFor` (5 min) | The ranked stories of one feed                   |
| `item:{id}`    | 15 min                     | One story, or no story for a skipped item        |
| `pollopt:{id}` | 15 min                     | One poll option, or no option for a skipped item |

- `StoriesAccessor.GetStoriesAsync` reads the snapshot of the feed of the query and returns the page of the query. The page holds the stories of that page, the totals, and `UpdatedAt`. `UpdatedAt` is the time of the load.
- When the snapshot is not fresh, the accessor loads it again. Callers that arrive during the load share it.
- When the load fails and an old snapshot is kept, the accessor returns it with `IsStale` true. When no snapshot is kept, it throws `NewsFeedException`.
- Each feed has its own cache entry and its own load, so a failed feed does not fail another feed. The feeds are `Top`, `New`, `Best`, `Ask`, `Show`, and `Job`. They read `topstories.json`, `newstories.json`, `beststories.json`, `askstories.json`, `showstories.json`, and `jobstories.json`. A feed value that `FeedKind` does not define makes the accessor throw `ArgumentOutOfRangeException`. `FeedManager` rejects such a value before the call, with an error on the field `feed`.
- `StoriesOptions` binds the section `Stories`. The keys are `DiscussionUrlPrefix`, `FreshFor`, `MaxStories`, `MaxConcurrency`, `MaxTitleLength`, `MaxUrlLength`, `MaxListBytes`, `MaxItemBytes`, `MaxAuthorItems`, and `MaxUserBytes`. `DiscussionUrlPrefix` must be an absolute https address, and every other value must be above 0. The app does not start when a value is not valid.

### The load of the top feed

1. Get the list of ids from `topstories.json`.
2. Fetch the items that are not in the cache, at most `Stories:MaxConcurrency` (8) requests at the same time. An item that fails is logged and left out. A load where no story loads throws.
3. Fetch the options of each poll through `pollopt:{id}`, at most `Stories:MaxConcurrency` at the same time. A failed option is logged and left out.
4. Keep the first `Stories:MaxStories` (500) stories. Rank them from 1 in feed order. Set `FetchedAt` to the time of the load.
5. Log the miss with the stories, the item requests, and the duration.

`Mapper.MapStory` skips an item that is null, deleted, dead, without a title, or of a type other than `story`, `job`, or `poll`. It sets `Story.Type` from the item type. It cuts the title to `Stories:MaxTitleLength` (300) characters. It keeps only an http or https address of at most `Stories:MaxUrlLength` (2048) characters. It turns the HTML text into plain text.

A poll keeps the first `StoriesLimits.MaxPollOptions` (30) ids of its `parts` in `Poll.OptionIds` and the real number of parts in `Poll.OptionCount`. A poll with no `parts` has no option ids and the option count 0. A story or a job has `Poll` null.

`Mapper.MapPollOption` skips an item that is null, deleted, dead, of a type other than `pollopt`, or whose `poll` is not the id of the poll. It turns the HTML text into plain text and cuts it to `StoriesLimits.MaxPollOptionLength` (300) characters. It skips an option whose text is empty. The votes of an option are its `score`. A failed option request is not cached.

### The updates list

| Key       | Fresh for | Content                                |
| --------- | --------- | -------------------------------------- |
| `updates` | 10 s      | The item ids that `updates.json` named |

- After the load of the list of ids and before the load of the items, the accessor reads `updates` through the cache. The cache runs the fetch once in 10 seconds for all callers and all feeds.
- The fetch calls `GetUpdatesAsync` with `Stories:MaxListBytes`. It removes `item:{id}` and `pollopt:{id}` for each id in `items`. The next load fetches only those items and options again.
- When `updates.json` fails or holds invalid JSON, the fetch logs the warning `The list of updated items could not be read. Cached items are kept.` and returns an empty list. The feed still loads. A cancel by the caller is not caught.
- The fetch also removes `author:{id}` and `author-stories:{id}` for each name in `profiles`. The field is optional, so an answer without it still parses.

### The author profile and stories

| Key                   | Fresh for | Content                                                                                                                     |
| --------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------- |
| `author:{id}`         | 10 min    | `AuthorProfile?`. Null when Hacker News answers `null` for an unknown user.                                                 |
| `author-stories:{id}` | 10 min    | `StoriesSnapshot?`: the stories among the first `Stories:MaxAuthorItems` ids of `submitted`. Null when the profile is null. |

- `StoriesAccessor.GetAuthorAsync` reads `updates`, then `author:{id}`. `GetAuthorStoriesAsync` reads `author-stories:{id}` and returns the page of the query. Each method is in its own handler file.
- The `{id}` keeps the case of the request, because Hacker News user names are case-sensitive. A null profile is cached for 10 minutes, so a bad name does not cause a loop of requests.
- The profile load calls `GetUserAsync` with `Stories:MaxUserBytes` and `Mapper.MapAuthor`. The profile keeps the first `Stories:MaxAuthorItems` (100) ids as `RecentIds` and the length of the whole list as `SubmittedCount`.
- The load of the stories:
  1. Read `updates` through the cache, then read `author:{id}`. When the profile is null, the snapshot is null and no item is read.
  2. Read each id of `RecentIds` through the same item cache and the same private method as a feed (`item:{id}`, 15 min), at most `Stories:MaxConcurrency` (8) requests at the same time. A comment, a poll option, a deleted item and a dead item give no story, and the cache keeps that null.
  3. Keep the stories in the order of `submitted`. Rank them from 1. Set `FetchedAt` to the time of the load.
  4. Log the miss with the author, the stories, the item requests, and the duration. The log never holds a client address.
- The load throws `NewsFeedException` only when every item request failed (`LoadStats.ItemFailures` equals the number of ids). An author with only comments gets an empty page. The feed load keeps its own rule: it throws when no story loads.
- The page comes from `StoriesQueryRules.GetPage` with `Trending` false, `OnlyWithLink` false, and `Sort` `Rank`. The accessor sets `IsTrending` to false on each story, because a trending rule compares a story with its feed.
- When Hacker News fails and a value is kept, the accessor returns it with `IsStale` true. A list load that finds a stale profile throws, so the cache serves the kept list as stale. With no kept value, it logs a warning and throws `NewsFeedException` with the message "The author is not available.". A cancel by the caller is not caught.
- `Mapper.MapAuthor` gives null for a null user and for a user with no id. It turns `about` into plain text with the rules of a comment and cuts it to `StoriesLimits.MaxAboutLength` (2000) characters.
- The cap of 100 items keeps the cache small: one author adds at most 102 keys, and `Cache:MaxEntries` is 10000. An author with more than 100 items shows only the stories among the newest 100 items.

### The comments of a story

| Key                          | Fresh for | Content                               |
| ---------------------------- | --------- | ------------------------------------- |
| `comments:{storyId}:{limit}` | 5 min     | The first `limit` comments of a story |

- `StoriesAccessor.GetCommentsAsync` reads the story, then the first `limit` `kids` of the story. It keeps the order of the `kids`. It sends at most `Stories:MaxConcurrency` (8) item requests at the same time.
- A story that is missing, deleted, dead, or without `kids` gives an empty list.
- The comments do not use the item cache. They have their own key.
- A comment that fails is logged and left out. A load where every comment request fails throws `NewsFeedException`, so the cache does not keep that empty list.
- When the story fails to load, the accessor logs a warning and throws `NewsFeedException` with the message "The comments are not available." and the cause as inner exception.
- The accessor trusts `Limit`. The caller sets it.

`Mapper.MapComment` skips an item that is null, deleted, dead, empty, or of a type other than `comment`. It turns the HTML text into plain text and cuts it to 600 characters. A missing author becomes an empty string.

### Registration

- `AddAccessors(services, configuration)` in `NewsFeed.Accessors` is the only place that registers an accessor. It calls `AddUtilities` and registers `IStoriesAccessor` as a singleton `StoriesAccessor`.
- `AddManagers(services, configuration)` in `NewsFeed.Managers` calls `AddAccessors` and registers `IFeedManager` as a scoped `FeedManager`. `Program.cs` calls `AddManagers` only.
- `Api` references the manager interface, the manager service, `NewsFeed.Accessors`, `Common`, and `NewsFeed.Utilities`. It calls the manager only and never calls an accessor.

### Response compression and static file cache

- `UseResponseCompression` runs before the exception handler. Compression is on for HTTPS. The providers are Brotli (level `Fastest`), then gzip. The MIME types are the defaults plus `application/problem+json`. Static files keep their `Vary: Accept-Encoding` header.
- `StaticAssetCache.Apply` sets `Cache-Control` on static files by file name:

| File                                                                                                                                 | `Cache-Control`                       |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| `index.html`                                                                                                                         | `no-cache`                            |
| `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `logo-heat.png` (the files without a hash)                                     | `public, max-age=300`                 |
| A build file: `-` and a hash of 8 or more letters or digits before the extension `js`, `css`, `woff`, `woff2`, `png`, `svg` or `ico` | `public, max-age=31536000, immutable` |
| Any other file                                                                                                                       | No header                             |

- `UseStaticFiles` and `MapFallbackToFile` both use `StaticAssetCache.Apply`.

### Session answers

- A stories, comments or author request with no valid session cookie gets `403` problem details with no `ETag`. The body holds no detail about the cookie. The answer of `GET /api/v1/session` has `Cache-Control: no-store`.

### HTTP headers

- The stories endpoint and the comments endpoint send `Cache-Control: private, max-age=30` and `Vary: Accept-Encoding`.
- The author routes send `Cache-Control: private, max-age=60`, `Vary: Accept-Encoding` and a weak `ETag`. `EntityTags.For(updatedAt, isStale, source)` makes the tag, and `ForPage` calls it with the query string. The author routes pass the path and the query string, so two authors never share a tag. `If-None-Match` with the same tag, or `*`, gives `304` with the same headers. A `404` answer has no `ETag` and no `Cache-Control`, so a `*` never gives `304` for an unknown author.
- The stories endpoint sends a weak `ETag` (`W/"..."`). The tag is a hash of the snapshot time, the stale flag, and the query string. An `If-None-Match` header that holds the same tag, or `*`, gets `304` with the same `ETag`, `Cache-Control`, and `Vary`. The comparison is weak. The comments endpoint sends no `ETag`.

### Warm-up

- A callback on `ApplicationStarted` calls `IFeedManager.WarmUpAsync`, which loads the six feeds at the same time. It runs in the background and does not delay the start. A feed that fails is logged, and the other feeds still load.
- `WarmUpAsync` takes only the token, because it has no other input. `FeedManager` calls `IStoriesAccessor.WarmUpAsync` one time. The accessor reads the snapshot of each `FeedKind` at the same time.

## Front end

### Libraries (checked 2026-12-16)

| Package                                | Version | Use                                               |
| -------------------------------------- | ------- | ------------------------------------------------- |
| `@angular/core`                        | 22.3    | The framework. Standalone components and signals. |
| `@angular/material` and `@angular/cdk` | 22.3    | The controls.                                     |
| `@paper-design/shaders`                | 0.0.84  | The heatmap of the loading screen.                |

### Color

- One calm accent (a dark green). Surfaces and text are neutral.
- Colors are CSS variables in one place. Components never hard-code a color.
- The roles are the accent (`primary`), the warm `secondary`, the `neutral` surfaces, `error`, and `success`.
- Never edit `theme-tokens.scss` by hand. The header of the file says so.

### Material

- Material gives keyboard behavior and ARIA. Our `--color-*` tokens give the look, through the `--mat-sys-*` variables.
- The theme follows `prefers-color-scheme`. A `data-theme` attribute on `html` with the value `light` or `dark` forces one theme.
- All colors are CSS variables. Both themes keep a contrast of 4.5:1.
- The theme uses CSS `color-scheme` and `light-dark()`, so no script runs before the first paint.

### Fonts

- The app loads no font from another host.
- After `ng build`, a preload link for the body font (Rubik 400) and the display font (Plus Jakarta Sans) is added to the built `index.html`.

### Dev server

- In development the app runs on port 4200 and the API runs on port 5056. The script `start` runs `ng serve --ssl --proxy-config proxy.conf.json`.
- `webapp/proxy.conf.json` sends `/api` and `/health` to `http://localhost:5056`, so the browser sends no cross-origin call.
- The dev server uses a self-signed certificate that Angular creates.

### Folder structure

| Folder                                     | Content                                                               |
| ------------------------------------------ | --------------------------------------------------------------------- |
| `core/http/`                               | `api-client`, `api-config`, `api-error`                               |
| `features/authors/`                        | `author-page`                                                         |
| `features/authors/data/`                   | `author.models`, `author-query`, `authors-api-client`, `author.store` |
| `core/i18n/`                               | `language.service`, `transloco-bundled-loader`, `en.json`, `es.json`  |
| `core/human-check/`                        | `human-check`, `human-check.interceptor`                              |
| `app.ts`, `app.config.ts`, `app.routes.ts` | The shell (the router outlet), the providers, and the routes          |
| `features/stories/data/`                   | `updated-time`: the age of the data as text                           |

### App shell

- `app.ts` is the shell. It has the selector `app-root` and `OnPush`. It holds a skip link, a sticky `header` with the brand, and a `main` element with the router outlet.
- The brand is the icon `phosphorLinkSimple` and the text of the key `app.brand`. It is a link to `/`. On another page, a click opens the home page. On the home page, a click scrolls to the top, with no animation when the reader prefers reduced motion. A click with a modifier key keeps the browser default.
- The skip link moves the focus to the element with the id `stories-list`. A plain fragment link would leave the page, because of the base `href`.
- The skip link shows only when it has the focus.
- The header shows `<span class="updated">` with the key `header.updated` when `StoriesStore.updatedAt` has a value.

### Names

- `kebab-case` files, `PascalCase` classes, and a TSDoc summary on each exported class, function, and service.
- All commands use pnpm. Never use npm or yarn.

### Models

- `features/stories/data/stories.models.ts` holds the types of the API responses: `StoryItem`, `StoryType`, `PollOption`, `PollResults`, `Comment`, `CommentsResponse`, and `StoriesResponse`.
- `StoryItem` has `type` (`StoryType`: `Story`, `Job`, or `Poll`) and `poll` (`PollResults` with `options` and `optionCount`, or `null` for a story that is not a poll).
- Each field has the name of the field in the JSON. A nullable C# field is `T | null`. The ids and the times are strings.
- The file holds data only. It has no logic. `StoriesQuery` holds `page`, `pageSize`, `search`, `sort`, `hasLink`, `feed`, `trending`, and `type`, and `DEFAULT_QUERY` holds the first page of `PAGE_SIZE` stories with no filter.

### API client

- `ApiClient` (`core/http`) is the one door to the API. It adds `API_BASE` (`/api/v1`) before a path. `API_BASE` is the only place that holds the path.
- It runs a request again after no answer, 502, 503, or 504. It retries two times. The first wait is 400 ms (`RETRY_DELAY_MS`) and each next wait is one step longer.
- `toApiError` reduces a failed call to `unavailable` (503), `rateLimited` (429), `notFound` (404), or `unknown`. It reads a `Retry-After` header of digits into `retryAfterSeconds`, else `null`. It finds an HTTP error in the `cause` of an `Error`.
- A feature client calls `ApiClient`. `StoriesApiClient` gets `GET /api/v1/stories`. `AuthorsApiClient` (`features/authors/data`) gets `GET /api/v1/authors/{id}` with `profile(id)` and `GET /api/v1/authors/{id}/stories` with `stories(id, query)`. It encodes the id with `encodeURIComponent`, sends `search` only when it is not empty, and keeps no cache: two calls make two requests.

### Components

- **Wrapped Material:** a shared component wraps a Material part that the app reuses. A feature passes data in and gets events out. Each wrapper keeps its Material overrides in one place, with no `::ng-deep`.

| Shared component | Wraps                     | Inputs and outputs                                                                                                |
| ---------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `app-segmented`  | `mat-button-toggle-group` | `options` (id, label, shortLabel, icon, selected, count, disabled, title, showLabel), `label`, `multiple`; `pick` |
| `app-pager`      | `matButton`, `matInput`   | `page`, `pageCount`, `summary`, `busy`; `pageChange`                                                              |

- **Segmented look:** `app-segmented` reads five CSS custom properties, and each has a default: `--segmented-padding`, `--segmented-text-size`, `--segmented-icon-display`, `--segmented-label-display`, and `--segmented-short-display`. A parent sets them on the element.

### Stories store

- `StoriesStore` (`features/stories/data`) is provided in root. It holds an `rxResource` whose stream calls `StoriesApiClient.stories(query)`. It loads when the store is created and when the URL query changes.
- It exposes eight read-only signals: `query`, `result` (the last `StoriesResponse`), `status` (`StoriesStatus`), `refreshing`, `isEmpty`, `error`, `updatedAt`, and `isStale`.
- `status` is `error` after a failed call, `loading` while no result exists, and `loaded` otherwise. `isEmpty` is true when the status is `loaded` and the page has no stories.
- `error` is the `ApiError` that `toApiError` gives, or `undefined`. `retry()` loads again and clears the error.
- Components read state from the store and never call the API client.
- `updatedAt` and `isStale` read the last loaded page and keep their value while the next page loads.
- `UpdatedTime` (`features/stories/data`) is provided in root. Its signal `time` is empty when there is no `updatedAt`. Otherwise it is `formatRelativeTime` of `updatedAt` in the active language. A clock signal updates each second. The reference time is the later of now and `updatedAt`, so a server clock that runs ahead shows 0 sec.
- `app-stories` shows `<p class="stale" role="status">` with the icon `phosphorWarningCircle` and the key `header.stale` when `isStale` is true. The icon has `aria-hidden`.

### List state in the URL

- The URL query is the source of the list state. `queryFromParams` (`stories-query.ts`) reads `page` from the URL. A missing or invalid page gives page 1. `queryToParams` writes `page` and leaves out the default page, so the first page has no query string.
- The URL cannot set the page size. `PAGE_SIZE` in `stories.models.ts` is the only place with the number 10. The web app asks the API for `pageSize=10`.
- `goToPage(page)` of `StoriesStore` navigates and adds a history entry, so the Back button returns to the previous page. The new URL cancels the request in flight and loads the data.
- The store keeps the last page that loaded while the next page loads, and `refreshing` is true in this time. `app-stories` keeps the table in this time. After 150 ms (`SLOW_AFTER_MS`) it shows the skeleton.

### Feed chips

- `app-feed-chips` (`features/stories/components`) holds an `app-segmented` with seven chips: "All stories" (the `Top` feed), "New", "Best", "Ask HN" (the `Ask` feed, icon `phosphorQuestion`), "Show HN" (the `Show` feed, icon `phosphorEye`), "Jobs" (the `Job` feed), and "Saved". Each chip has an icon. The chip of the current feed is on.
- The feed chips hold no state. The URL query is the source. A click calls `StoriesStore.setFeed(feed)`, which navigates to page 1 of the feed.
- `FEEDS` in `stories.models.ts` lists the feeds in chip order, and `DEFAULT_FEED` is `Top`. `queryFromParams` reads `feed` in lowercase, and an unknown value gives the top feed. `queryToParams` writes `feed` in lowercase and leaves out the default feed. `StoriesApiClient` sends `feed` in each request.
- `app-feed-chips` also holds an `app-select` with the same feeds and "Saved (n)". The select value is the feed, or `saved` while `showSaved` is on. A pick of `saved` sets `showSaved`. Any other pick sets the feed and clears `showSaved`. The Saved option is disabled (`SelectOption.disabled`, bound to `mat-option [disabled]`) while nothing is saved.
- Both controls render. CSS hides one with `display: none`: the select below 900 px, the segmented control at 900 px and wider. Only the visible control is in the tab order. The select is 44 px high on a phone.
- Below 1600 px in Spanish, the chips show short texts. The first, Ask, and Show chips have short texts: "All" or "Todas", "Ask", "Show". `app-stories` puts the chips in its toolbar.
- `app-feed-chips` holds a second `app-segmented` with `multiple` on and two parts, "Trending" (flame icon) and "Polls" (`phosphorChartBar`). Each is a button with `aria-pressed`. Below 600 px only the icon shows.
- The toggles hold no state. The URL query is the source. A click on Trending calls `StoriesStore.setTrending(trending)`, which navigates to page 1. A click on Polls calls `StoriesStore.setType('Poll')`, or `setType(null)` to turn it off. It also navigates to page 1. A change of feed keeps Trending.
- Polls is a type filter, not a feed, because Hacker News has no poll list (ADR 0002). `StoriesQuery.type` is `'Poll'` or `null`. `SegmentedOption.title` sets the `title` attribute of a part.
- On the Job feed, Polls is disabled, is not pressed, and has the title "Jobs have no polls" (`chips.pollsOffOnJobs`). The part stays in the page with the disabled state, so it is not removed from the accessibility tree.
- `queryFromParams` reads `trending` as true only for the text `true`. `queryToParams` writes `trending` only when it is on. `StoriesApiClient` sends `trending` only when it is on.
- `queryFromParams` reads `type=poll` as `'Poll'`. Any other value, and any value with the Job feed, gives `null`. `queryToParams` writes `type=poll` only for `'Poll'` and never with the Job feed, so the default type is not in the URL. `StoriesApiClient` sends `type=Poll` only when the type is set, so each type has its own cache key.
- `setFeed('Job')` leaves the type out of the new URL. When the page loads with `feed=job` and a `type`, `StoriesStore` replaces the URL with the clean one, so the address bar has no `type`.

### Sort menu

- `app-sort-select` (`features/stories/components`) is an `app-select` with the accessible name "Sort by". The options are "Top ranked" (`rank`), "Most points" (`points`), "Most discussed" (`comments`), and "Newest first" (`newest`). `app-stories` puts it at the end of the toolbar.
- The menu holds no state. The URL query is the source. A pick calls `StoriesStore.setSort(sort)`, which navigates to page 1. A value that is not an order is ignored.
- `SORTS` in `stories.models.ts` lists the orders in menu order. `queryFromParams` reads `sort`, and an unknown value gives `rank`. `queryToParams` writes `sort` only when it is not `rank`. `StoriesApiClient` sends `sort` as `Rank`, `Points`, `Comments`, or `Newest`.
- `hasLink` is true only for the text `true`. `queryToParams` writes it only when it is on, and `StoriesApiClient` sends it only when it is on. No control turns it on. Only a link with `hasLink=true` sets it. `StoriesStore.setHasLink(hasLink)` navigates to page 1.

### Search field

- `app-search-field` (`shared/search-field`) wraps `mat-form-field` with `matInput`. Its inputs are `value`, `label`, `placeholder`, `clearLabel`, `maxLength`, and `inputId`. Its output is `valueChange`. It holds no state.
- The clear button shows only while the text is not empty. A press empties the text and returns the focus to the input.
- `app-stories` puts the field in the toolbar with the id `search-input`. A change calls `StoriesStore.setSearch(text)`.
- `StoriesStore.searchText` follows the URL. `setSearch` shows the text at once. After 300 ms without typing, the store navigates with the text and page 1, and replaces the history entry.
- `queryFromParams` reads `search` and cuts it to `SEARCH_MAX_LENGTH` (100), the API limit. `queryToParams` writes `search` only when it is not empty. `StoriesApiClient` sends it only when it is not empty.
- With a search text, `app-empty-state` says `No stories match "<text>"` and offers "Clear search". The button empties the search and moves the focus to `search-input`.
- With the Polls filter on, no search text and no link filter, `app-empty-state` says "No polls in this feed." (`empty.polls`) and offers "Show all types" (`empty.showAllTypes`). The button calls `StoriesStore.setType(null)`.
- With the Trending filter on and no search text, no link filter and no Polls filter, `app-empty-state` says "No trending stories in this feed." (`empty.trending`) and offers "Turn off Trending" (`empty.trendingOff`). The button calls `StoriesStore.setTrending(false)`.

### Pager

- `app-pager` (`shared/pager`) has the inputs `page`, `pageCount`, `summary`, and `busy`, and the output `pageChange`. The parent writes `summary`, so the pager holds no text about stories. While `busy` is true, the navigation has `aria-busy` and the buttons stay enabled.
- The pager shows First, Previous, numbered pages with an ellipsis, Next, and Last. The current page uses `aria-current="page"` and the filled button.
- `pageWindow(page, pageCount)` (`page-window.ts`) gives up to 7 pages in full. With more pages it always gives 7 entries: the first page, the last page, the current page with its neighbors, and `'ellipsis'`. The controls keep their position from page to page.
- A "Go to page" number input and a Go button jump to any page. A typed page stays inside 1 to `pageCount`, so a value outside the range goes to the nearest valid page.
- After a page change, the focus stays on the pressed button. When the page change disables that button, the pager moves the focus to a button that works. A polite live region says "Page X of Y".
- `app-stories` shows the pager in the card below the table when the total is above 0.

### Saved store

- `SavedStore` (`features/stories/data`) is provided in root. It keeps the saved stories in localStorage under the key `SAVED_KEY` (`newsfeed.saved`). It uses `readStored` and `writeStored`, so a blocked storage keeps the list for the visit only.
- It exposes the read-only signals `stories` (the newest save first) and `count`, and the methods `toggle(story)`, `isSaved(id)`, and `remove(id)`. `toggle` returns true when the story is saved now. Each change writes the whole list as JSON.
- The stored value is untrusted input. A value that is not valid JSON or not an array gives an empty list. The store keeps an entry only when each field of `StoryItem` has the right type, and drops the other entries.
- An old entry has no `type` and no `poll`. The store keeps it and reads a missing `type` as `Story` and a missing `poll` as `null`. The store drops an entry with a `type` that is not `Story`, `Job`, or `Poll`. It also drops an entry with a `poll` that is not `null` and not a valid `PollResults` (an `optionCount` number and `options` with `id` and `text` strings and a `votes` number).
- `arrangeSaved` (`saved-list.ts`) filters the saved stories by search text (title or address), Trending (the value at the time of saving), hasLink, and the type (`Poll` keeps only the saved polls). It sorts by rank (the order of saving), points, comments, or newest, and numbers the ranks from 1.
- `savedPageCount` is at least 1. `savedPage` cuts one page of `PAGE_SIZE` stories.
- `SavedView` (`saved-view.ts`) is provided in root. It reads the query of `StoriesStore` (search, sort, Trending, hasLink, type) and gives the `page` and the `listing` (one page of the saved stories). It makes no API call. `goToPage` sets the page. A new query goes back to page 1.
- The bookmark button of `app-story-actions` calls `SavedStore.toggle`. It is a native button with `aria-pressed` from `isSaved`. Its name is "Save link" or "Remove bookmark" from the keys `table.save` and `table.unsave`.
- "Saved" is the seventh chip of `app-feed-chips`, with the count of `SavedStore`. It is off while nothing is saved. The model `showSaved` holds the choice. A click on a feed chip leaves the Saved view.
- `app-stories` shows the Saved view with the `SavedView` listing. The view stops `StoriesStore` from loading while it shows (`paused`). The page sets this in the click handler. The URL does not hold the Saved view.
- `paused` also stops the store while the author page shows (see "Author page"). The shell creates the store before the lazy author page loads, so `paused` starts true when the first path begins with `/authors/` (`Location.path()`). Without this, a direct visit to an author page sends one request to `/api/v1/stories`.
- `app-empty-state` says "Nothing saved yet. Use the bookmark on a story." when nothing is saved, and "No saved stories match these filters." when the filters hide every saved story. With a search text, it shows the search message and "Clear search" in place of these two messages.

### Human check

- `HumanCheck` (`core/human-check`) sends `GET /api/v1/session` once and keeps the answer. A later call does not ask again. A failed call is not kept, so the next call asks again.
- `humanCheckInterceptor` waits for `HumanCheck.ensure()` before each call to `/api/v1/`. It does not guard `/api/v1/session` or any other path.
- When `ensure()` fails, the call fails with that error and the app sends no call to the API.
- `HumanCheck` reads the answer. When `required` is true and `active` is false, it loads the script from `scriptUrl` once and runs the Turnstile widget with `siteKey`. The widget uses the appearance `interaction-only` in a `div.human-check` in the page body. The app removes the `div` when the widget ends.
- The app posts `{ challengeToken }` to `POST /api/v1/session`. A good answer is kept. A failure of the script, the widget, or the post is not kept, so the next call asks again.
- The policy in `SecurityHeaders:ContentSecurityPolicy` names the host of `HumanVerification:ScriptUrl` in `script-src`. It has no `'unsafe-eval'`.
- When a call to `/api/v1/` gets `403`, `humanCheckInterceptor` calls `HumanCheck.renew()` and sends the same call again one time. A second `403` goes to the caller. A call to `/api/v1/session` never starts a renewal. Another error passes through with no new session.
- `renew()` runs the widget again, also when the old session looked active, and posts the new token. Calls that run together share one check. A failed renewal is not kept, so the next call asks again.

### Language

- `LanguageService` (`core/i18n`) holds the active language. The first language is the saved one, then the browser language when the app has a file for it, then English.
- The choice is saved in `localStorage` under the key `newsfeed.language`. `setLanguage` writes it. A saved value that is not a language of the app is ignored.
- `readStored` and `writeStored` (`core/stored-value`) read and write `localStorage`. A blocked storage gives `null` on read and a write does nothing.
- `app-select` (`shared/select`) wraps `mat-select`. Its inputs are `options`, `value`, `label`, and `busy`. Its output is `valueChange`. It holds no state.
- `app-language-switch` (`shared/language-switch`) is an `app-select` of the two languages. Each language shows in its own language. The label is the key `language.label`. The header holds it.
- The mutation run of `language.service.ts` also runs `language-switch.spec.ts`.

### Theme

- `ThemeService` (`core/theme.service`) holds the active theme in the signal `theme`. The first theme is the saved one, then the system theme from `(prefers-color-scheme: dark)`.
- The choice is saved in `localStorage` under the key `newsfeed.theme`, through `readStored` and `writeStored`. A saved value that is not `light` or `dark` is ignored.
- A saved theme sets `data-theme` on `html`. With no saved theme the attribute is absent and the system applies. The theme follows a system change until the reader chooses.
- `setTheme` saves the choice. It uses a view transition when the browser has one. It turns CSS transitions off for two frames with the class `theme-switching`.
- `app-theme-toggle` (`shared/theme-toggle`) is a button with `aria-pressed`. Its label is the key `theme.dark`. The icon shows the theme that a press sets. With reduced motion the icon fades and does not rotate. The touch target is 44 px on a phone. The header holds it.
- The mutation run of `theme.service.ts` also runs `theme-toggle.spec.ts`.

### Stories page

- `Stories` (`features/stories`) has the selector `app-stories` and `OnPush`. The route `**` shows this page.
- It injects `StoriesStore`. A container with the id `stories-list` and `tabindex="-1"` is the target of the skip link.
- A visually hidden `<h1>` shows the key `page.title`. The page has no visible heading.
- The loading screen shows until the first load ends, with a result or with an error. It leaves with the class `screen-leave`.

### App routes

- `app.routes.ts` has two routes. `authors/:id` loads `AuthorPage` lazily. The route `**` shows `Stories` and comes last, so it takes every other path.

### Author page

- `AuthorPage` (`features/authors/author-page.ts`) has the selector `app-author-page` and `OnPush`. It provides `AuthorStore` and does not use the stories store for data.
- When the page is created, it sets `StoriesStore.paused` to true. In `DestroyRef.onDestroy` it sets it to false. The shell loads the top list on every page, so the flag stops that load while the page shows. The shell does not change.
- The page shows, in order: a link "Back to stories" (`routerLink="/"`, key `author.back`); an `<h1>` with the author id; the `about` text; the join month (`author.joined`); the karma, the count of posts, and the account age in whole years or days (`Intl.NumberFormat`); the stale note when `isStale` is true; `app-search-field` with `inputId="search-input"`; the note `author.capNote`; and a card.
- The `about` text goes through `linkify`. Only `http` and `https` addresses become links, with `rel="noopener noreferrer nofollow ugc"`. The page never uses `innerHTML`.
- The card holds the list container `<div id="stories-list" tabindex="-1">`, the target of the skip link, and `app-pager` when the total is above 0. The container shows `app-story-table-skeleton` while the stories load, the error text with a Retry button when `AuthorStore.error` has a value, the empty text (or the no-match text with Clear search) when the total is 0, and `app-story-table` otherwise.
- A 404 (`error.kind` is `notFound`) shows the text `author.notFound` and the back link, and nothing else. Another error shows `author.error` and a Retry button that calls `AuthorStore.retry()`.
- The list has no sort. It is always newest first, and the page shows only the stories among the newest posts of the author (key `author.capNote`).
- The texts use the keys `author.*` in `en.json` and `es.json`.

### Loading screen

- `app-loading-screen` (`shared/loading-screen`) covers the whole page and has `aria-hidden="true"`. Its text is the key `list.loadingFeed`. The text is not the only notice.
- After the first render, the component loads `@paper-design/shaders` in its own chunk. It draws a heatmap of the logo in the four `--color-heat-*` colors. It reads the colors at run time, and has no color of its own.
- The texture of the heatmap is a PNG that `pnpm logo-heat` makes (`scripts/generate-logo-heat.mjs`), so the browser does no image processing.
- With no WebGL, or when the image fails, only the text shows. With reduced motion, the rings stay off.
- The screen fades out over 600 ms when the first load ends.

### Story table skeleton

- `app-story-table-skeleton` (`features/stories/components`) shows `PAGE_SIZE` placeholder rows with bars for the rank, the title, the domain, the author, and the age. The rows have the height of the story rows, so the page does not jump.
- The host has `role="status"` and the label from the key `list.loading`. The bars have `aria-hidden="true"`. With reduced motion, the shimmer stops.
- `app-stories` shows the skeleton in the container `stories-list` while the store status is `loading`.

### Error and empty states

- `app-error-state` (`features/stories/components`) is a short, centered box with an icon, a title, a hint, and the button "Retry". The button is a native button that calls `StoriesStore.retry()`.
- The title depends on the kind of `store.error()`: `unavailable` gives "Stories are not available right now.", `rateLimited` gives "Too many requests.", and `unknown` gives "Could not load stories." The text has no status code and no URL.
- The hint is "Try again in a moment." With `retryAfterSeconds`, it is "Try again in 30 seconds" or "Try again in 1 second". The kind `unknown` has the hint "Something went wrong. Check your connection and try again."
- `app-empty-state` shows "No stories yet." when `store.isEmpty()` is true. With `hasLink` on, it shows "No stories with a link." and the button "Show all stories". The button calls `StoriesStore.setHasLink(false)`. With the Polls filter on, it shows "No polls in this feed." and the button "Show all types". With the Trending filter on, it shows "No trending stories in this feed." and the button "Turn off Trending", which calls `StoriesStore.setTrending(false)`.
- Each component has a live region with `role="status"` that is always in the page, so the text is announced once when it appears.
- `app-stories` shows the error state, then the empty state, in the container `stories-list`. The skeleton has priority while the store status is `loading`.

### Story table

- `app-story-table` (`features/stories/components`) is a `mat-table` on native table elements, with `OnPush`. Its inputs are `stories`, `firstRank`, `caption`, `linkAuthor` (default true, passed to `app-story-title`; the author page sets it to false), and `busy` (default false: a progress bar shows and the table has `aria-busy`).
- The columns are "#", "Story & domain", "Points", "Comments", "Posted", and "Actions". Each header is plain text in a `<th scope="col">`. No column sorts the list. The table has no ARIA grid roles.
- The `<caption>` is visually hidden and shows the key `table.caption`, for example "Showing 1-10 of 45 stories". `app-stories` shows the same text in a line above the list, with `aria-hidden="true"`.
- The rank is `firstRank` plus the row index, with two digits. `app-stories` sets `firstRank` to `(page - 1) * pageSize + 1`.
- The comments cell is a link to the Hacker News discussion in a new tab. Its label is the key `table.commentCount` or `table.commentCountOne`.
- Below 900 px each row is a card with the title, the age, the points, and the comments. The header row, the rank cell, and the posted cell are hidden.
- `app-stories` shows the table in the container `stories-list` when the store has a result and is not in the state loading, error, or empty.

### Story title

- `app-story-title` (`features/stories/components`) has the inputs `title`, `link`, `author`, `rank`, `domain`, `age`, `trending`, `poll` (default false), and `linkAuthor` (default true). It shows the title link, the domain, the author, the age, and a flame when `trending` is true.
- When `poll` is true, a tag with the key `table.poll`, "Poll", shows after the title. The table passes `!!row.story.poll`. A truthy test is needed because a page that `sessionStorage` cached before polls existed has no `poll` field.
- The table passes the `url` of the story as `link`. A story with no `url` gets its `discussionUrl` and the domain `news.ycombinator.com`. Any other domain is the host name without `www.`.
- Each link has `target="_blank"` and `rel="noopener noreferrer"`. The title has a visually hidden text from the key `table.openLink`.
- The author is a native link to `/authors/{author}` with the visible text "@author" and the accessible name from the key `table.authorLink` ("Stories by {{author}}"). Only one of the two lines (`by-line`, `age-line`) is visible at each width, so a screen reader reads one link. An empty author and `linkAuthor` false (the author page) show plain text. Below 900 px the link has a 44 px touch target.
- The domain is a link to the same page. It is not a tab stop and has `aria-hidden="true"`, so a screen reader reads one link for each story.

### Story actions

- `app-story-actions` (`features/stories/components`) has the inputs `story`, `detailsId`, `link`, and `open`, and the output `toggled`. It shows the bookmark button and the comments arrow. Below 900 px it also shows a link that opens `link` in a new tab.
- The arrow is a native button. It is disabled when `commentCount` is 0 and the story has no poll. It sets `aria-expanded` from `open`, `aria-controls` from `detailsId`, and its name is "Show comments" or "Hide comments" from the keys `table.showComments` and `table.hideComments`.
- For a poll the name is "Show poll results" or "Hide poll results" from the keys `table.showPoll` and `table.hidePoll`. A `computed` picks the key with `if` and `else`. The poll test is truthy (`!!story().poll`), as in the story title.
- `app-story-table` shows the component in the column "Actions". Below 900 px the bookmark and the arrow take grid areas of the card.

### Poll results

- `app-poll-results` (`features/stories/components`) has the required input `poll` (`PollResults`) and `OnPush`. `app-story-table` shows it in the details row above `app-story-comments`, with `@if (row.story.poll; as poll)`.
- It shows an `<ol>` with the label of the key `poll.label`. Each `<li>` has the option text, the key `poll.votes` ("{{count}} votes, {{percent}}%") or `poll.votesOne`, and a bar. The option text uses interpolation and never `innerHTML`.
- The bar has `aria-hidden="true"`, so the number is also in the text. Its width is the share of the option. The options keep the order of the API.
- `pollShares` (`features/stories/data/poll-shares.ts`) gives the rounded percent of each option. The base is the sum of the votes of the options that show. A sum of 0 gives 0 for each option. The shares can add up to 99 or 101.
- A poll with no options shows the key `poll.empty` and no list. When `optionCount` is more than the number of options, the key `poll.partial` shows, for example "Showing 30 of 40 options".
- The bar uses the tokens `--color-primary` and `--color-surface-high`. With motion allowed, the bar grows with `scaleX` in 240 ms. With reduced motion it shows at its final width.

### Story comments

- `app-story-comments` (`features/stories/components`) has the inputs `storyId` and `discussionUrl`. It loads the comments with `StoriesApiClient.comments(storyId)`.
- While the comments load, it shows 3 skeleton lines. Then it shows each comment as "@author · age" and the text. The author is a link to `/authors/{author}` with the name from the key `table.authorLink`. An empty author stays text. The text uses interpolation and never `innerHTML`.
- A story with no comments shows the key `comments.empty`. A failed load shows the key `comments.error`, "Could not load the comments.", and the button "Retry", which loads the comments again.
- The link "Read full discussion" (`comments.readAll`) always shows, and it is disabled while the comments load. It opens `discussionUrl` in a new tab with `rel="noopener noreferrer"`. Below 900 px it sits at the end of the heading line.
- `StoriesApiClient.comments` makes no retry, because the API already retries the web service. It keeps a list for 5 minutes, up to 40 stories, and does not keep a failure.
- `app-story-table` has one details row for each story, with the id `details-{id}`. The row is hidden when the comments are closed. The comments fade in. With reduced motion the row does not change size.

### Linkify

- `linkify` (`shared/linkify.ts`) splits a text into text parts and link parts. Only `http` and `https` addresses become link parts. Closing punctuation stays outside the link.
- A link in a comment has `target="_blank"` and `rel="noopener noreferrer nofollow ugc"`.

### Relative time

- `formatRelativeTime` (`shared/format-relative-time`) writes the distance between a time and now as short text in a language, for example "12 min. ago" or "hace 2 h". It uses `Intl.RelativeTimeFormat` with the style `short` and keeps one formatter for each language.
- It picks seconds, minutes, hours, or days, and drops the remainder.
- The table calls it with the active language. It writes the ages again when the stories or the language change.

### Page cache

- `StoriesApiClient` keeps each loaded page in a map. The key is the query string of the request.
- A page expires at the later of two times: `updatedAt` plus 5 minutes, and now plus 5 seconds. The 5 minutes match `Stories:FreshFor`. The 5 seconds stop a loop of calls for old data. The client cuts `updatedAt` to 3 fractional digits before it parses the time.
- A request for a page that has not expired makes no API call. The browser handles the entity tag of a page that did expire.
- The map holds at most 40 pages. When the client keeps a new page, it drops the expired pages and then the oldest pages above 40.
- The client saves the map in `sessionStorage` under the key `newsfeed.pages`. A new client reads it and ignores a broken value. The cache does not survive a closed tab.
- When a write fails, the client drops the older half of the pages and tries one time more. When the write fails again, only the memory cache stays.
- `clear()` removes every page and saves. `StoriesStore.retry()` calls it before the reload.

### Author store

- `AuthorStore` (`features/authors/data`) is provided by the page, not in root, so each page has its own store. It reads `id` from the route parameter `id` and the query from the URL query parameters `page` and `search`. `authorQueryFromParams` and `authorQueryToParams` (`author-query.ts`) call the functions of `stories-query.ts` and keep `page` and `search` only. The page size is `PAGE_SIZE`.
- It holds two `rxResource`: the profile (parameter: the id) and the stories (parameters: the id and the query). A change of page or search loads the stories only. The profile loads again only when the id changes.
- It exposes read-only signals: `id`, `query`, `searchText`, `profile`, `result` (the last `StoriesResponse`), `status` (of the profile), `listStatus` (of the stories), `refreshing`, and `error`. `result` stays while the next page loads and is cleared after an error or when the id changes.
- `error` is the `ApiError` of the profile or, when the profile did not fail, of the stories. A 404 gives the kind `notFound`.
- `goToPage(page)` navigates and adds a history entry. `setSearch(text)` shows the text at once. After 300 ms without typing, it navigates with the text and no `page`, and replaces the history entry. `retry()` loads both resources again.

### Toast

- `Toast` (`shared/toast/toast.ts`) is a service that holds the open messages in a signal. `show(messageKey, kind)` translates the key and adds a message. The kinds are `info` and `success`. `dismiss(id)` closes one message.
- The service holds at most 3 messages. A fourth message removes the oldest. A message closes by itself after 5 seconds.
- `hold()` stops every timer. `release()` starts them again. The stack calls `hold()` while the reader points at it or the focus is in it.
- `app-toast-stack` (`shared/toast/toast-stack.ts`) is in `app.ts`. It is a `role="region"` with `aria-live="polite"` and the label from the key `toast.region`.
- Each toast shows its text and a Close button. The button has the name from the key `toast.close`. A success toast also has a check icon. The newest toast is in front.
- A saved story shows a success toast with the key `toast.saved`. A removed story shows a plain toast with the key `toast.removed`. The status of a save is also in `aria-pressed` of the bookmark, so the toast is not the only place for it.
- The toast colors come from the theme tokens, in the light and in the dark theme.

## Crosscutting rules

- `ILog<T>` has `Information`, `Warning`, and `Failure` (the Error level). The template stays a template, so the values are named fields in the log. An exception goes as an exception, not as text in the message. `AddUtilities(services, configuration)` registers `ILog<>` as a singleton.
- Each class logs through `ILog<T>` with a constant message template. The values are named fields. A string with `$` breaks the named fields.
- A log field never holds a client address.
- Telemetry: `AddApiTelemetry` calls `UseAzureMonitor()` when the setting `APPLICATIONINSIGHTS_CONNECTION_STRING` has a value. Then the requests, the logs, and the metrics go to Application Insights. Without the value, nothing is sent. `deploy/main.bicep` creates the Log Analytics workspace (30 days, 0.1 GB a day) and the Application Insights resource, and gives the web app the connection string. Application Insights does not store IP addresses by default. Never turn the IP masking off. Read the data in the `requests` and `traces` tables.
- A catch block never swallows an exception: it logs it, handles it, or lets it go up.
- CI (`ci.yml`) is meant to run the unit tests and the end-to-end tests on each PR and each push to `main`. `dotnet`: format check, strict build, tests, and package audit. `web`: lint, format check, tests, build, and package audit. `coverage`: a coverage report in a PR comment and on the `badges` branch. It does not block a PR. At this time the triggers are off, so the owner starts a run by hand.
- The package audit fails the run only on a `schedule` run. `ci.yml` has no schedule now, so the audit never fails a run. Warnings as errors run in CI only, so a local build on a new SDK does not fail.
- Dependabot opens weekly update PRs for NuGet, npm, and GitHub Actions.
- Pre-commit: format and lint on staged files. Pre-push: build and tests.
- The report shows totals and each file under 80% lines or 80% branches.
- The front end uses `pnpm test:coverage` (`@vitest/coverage-v8`).
- The back end uses `backend/coverage.runsettings` (coverlet). Test projects, `NewsFeed.Testing` and generated files are not counted. The script merges the files of the test projects and takes the most hits for each line.
- The report does not block a PR. The goal is 80% lines and 80% branches in every file.
- `Api.IntegrationTests` can replace the primary handler of `HackerNewsHttpClient.ClientName` with `FakeHttpMessageHandler`, through `WithWebHostBuilder` and `ConfigureServices`. The test then runs the real mapper, accessor, manager and controller with no network call. `PollsTests` does this for polls.
- The API serves the built SPA from `wwwroot`.
- The API sends a strict set of security headers.

| Header                       | Value                                          |
| ---------------------------- | ---------------------------------------------- |
| Transport                    | HSTS                                           |
| `X-Content-Type-Options`     | `nosniff`                                      |
| `Referrer-Policy`            | `strict-origin-when-cross-origin`              |
| `Permissions-Policy`         | All features off                               |
| `Cross-Origin-Opener-Policy` | `same-origin`                                  |
| `Content-Security-Policy`    | Set in `SecurityHeaders:ContentSecurityPolicy` |

- Scripts never allow inline code. The policy sets `object-src 'none'`, so no plugin can load.
- Styles allow `unsafe-inline`, because Angular adds the styles of each component to the page as inline elements.
- `webapp/tests/e2e` is a private pnpm project with Playwright. The project `smoke` has `testDir` `./smoke` and `baseURL` from `E2E_BASE_URL`. It uses one worker and no retry.
- `watchCsp(page)` collects the console messages that name `Content-Security-Policy` and the `securitypolicyviolation` events, and returns the list.
- The checks tagged `@smoke` wait for a cold start, check that `GET /health` answers 200, and that `/` shows `app-root`. The fixture fails a check that causes a policy violation from `watchCsp`. The live site asks for the human check, which a test cannot pass, so no smoke check reads the list. The local end-to-end tests cover the list, the search, the paging and axe. The checks assume no fixed host.
- The run needs the API with the built web app.
- The project `chromium` runs when `E2E_BASE_URL` is not set. It has `testDir` `./specs`, one worker, and no retry. Its `webServer` starts `dotnet run --project ../../../backend/Api --no-launch-profile` on port 4311, or on `E2E_API_PORT`.
- The server runs with `ASPNETCORE_ENVIRONMENT` set to `Production` and `ASPNETCORE_WEBROOT` set to `webapp/dist/web/browser`. It is ready when `GET /health` answers 200.
- `webapp/tests/fake-hn` is a private Node project with no packages. `pnpm start` runs `server.mjs` on port 4310, or on `FAKE_HN_PORT`. The server uses only Node built-in modules.
- The fake server answers `GET /v0/topstories.json`, `GET /v0/newstories.json`, `GET /v0/beststories.json`, `GET /v0/askstories.json`, `GET /v0/showstories.json`, `GET /v0/jobstories.json`, `GET /v0/updates.json`, and `GET /v0/item/<id>.json`. An unknown item gives `null`. An unknown path gives 404. The top list holds the 45 stories and the 2 polls, in descending order of score. The polls are in no other list. A test that replaces the stories with `/__control/stories` gets a top list with only those stories, until `/__control/reset`. The new list is in descending order of time. The best list holds the 20 stories with the most comments. The job list holds 6 job posts. The ask and show lists hold 12 items each.
- `buildStories(seed, count)` builds the stories, 45 by default. With the 2 polls, the top list has 47 items. The same seed gives the same stories. Every second story has the title word "Rust", every seventh story has no `url`, and every fifth story has `text`.
- `buildPolls(seed)` builds two poll items and their `pollopt` items. The first poll has three options with votes. The second poll has three options with 0 votes. Only the top list names the two polls, and no list names a poll option. The fixture exports `FAKE_POLL_IDS` for the two ids.
- The fake server answers `GET /v0/user/<id>.json` for every author in the data, with `id`, `created`, `karma`, and `submitted`. `buildUsers(items)` builds the users. `submitted` holds the ids of the items of the user, newest first. An unknown user, such as `nobody`, gives `null`. The `fakeHn` fixture has `user(id)` and `poll(id)` to read them.
- The control paths under `/__control/` are `reset`, `delay`, `fail`, `fail-items`, `updates`, `stories`, and `requests`. A bad control body gives 400.
- The `webServer` of the project `chromium` starts the fake server before the API. The API gets `HackerNews__BaseUrl` set to the address of the fake server. The `fakeHn` fixture in `fixtures.ts` resets the fake server before each test.
- `pnpm test` in `webapp/tests/e2e` first runs `scripts/build-web-if-stale.mjs`. The script builds `webapp` when the build is missing or older than a source file.
- `AppPage` opens the page and runs an axe scan with the WCAG 2.0 to 2.2 rules at levels A and AA. The test from `fixtures.ts` fails on a content policy violation, through `watchCsp`.
- The CI job `e2e` builds the web app, installs Chromium, and runs `pnpm test` in `webapp/tests/e2e`.
- Every failure answers in the problem details format with the content type `application/problem+json`. `AddApi` calls `AddProblemDetails` and registers three exception handlers in this order: `RequestNotValidExceptionHandler`, `NewsFeedExceptionHandler`, and `UnhandledExceptionHandler`. `UseApi` calls `UseExceptionHandler`.
- `RequestNotValidException` gives 400 with `ValidationProblemDetails`. `errors` maps each field to its messages. The handler writes no log entry, because the client caused the error.
- `NewsFeedException` gives 503 with `Retry-After: 5`. The handler writes one warning, "A service is not available."
- Every other exception gives 500 with the title "An error happened." The handler writes one failure entry. The body has no exception message and no stack trace.
- The API limits each client with the built-in rate limiter. Each client address has one fixed window of one minute for each category, with no queue. The key stays in memory.
- The category `api` is a path under `/api`, so it covers `/api/v1/authors/**`, with `RateLimit:PermitPerMinute`, 60 by default. The category `static` is every other path with `RateLimit:StaticPermitPerMinute`, 300 by default. `/health` has no limit. A path below `/health` has the limit.
- A rejected call gets 429, `Retry-After` in seconds (at least 1), `Cache-Control: no-store`, a problem details body, and the security headers. The log entry is "Rate limit exceeded for {Category} requests." The log, the answer, and the options never hold a client address.
- The app stops at start when a limit is zero or less. The message starts with "RateLimit options are not valid".
- The forwarded headers read `X-Forwarded-For` and `X-Forwarded-Proto` with a limit of one hop. The client address after the forwarded headers is the partition key.
- `deploy/main.bicep` describes the hosting: one Linux App Service plan and one web app on it. The plan tier is a parameter and allows `F1` (the default) and `B1`. The runtime is a parameter with the default `DOTNETCORE|10.0`.
- The web app allows HTTPS only, TLS 1.2 or later, no FTPS, and HTTP/2. `alwaysOn` is off. The health check path is `/health`.
- The plan name and the web app name start with the `namePrefix` parameter (3 to 20 characters). The web app name adds a suffix from the resource group id.
- One web app serves the API and the built web app from one origin. The template adds no second site and no proxy. It needs no database and no storage account.
- The app setting `RateLimit__PermitPerMinute` comes from a parameter. The outputs are `url` and `siteName`.
- The workflow `.github/workflows/deploy.yml` starts by hand (`workflow_dispatch`) in the GitHub environment `production`. Only one deploy runs at a time, and a new run does not cancel a running one.
- The workflow logs in to Azure with OIDC. It reads the variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`, and `AZURE_LOCATION`. GitHub holds no Azure key.
- The workflow makes the resource group and deploys `deploy/main.bicep`. It builds the web app, publishes the API, and copies the web build into `wwwroot` of the output. Then it deploys the zip, waits for `/health` (8 tries, 15 seconds apart), and runs the smoke test on the URL.
- The workflow `.github/workflows/smoke.yml` runs the project `smoke` each day at 05:00 UTC, and by hand (`workflow_dispatch`) with the required input `url`. It has the permission `contents: read`, holds no key, and needs no Azure credential.
- The URL comes from the input `url`, or from the repository variable `SMOKE_URL`. When the URL is empty, the workflow prints a notice and skips every other step. Otherwise it installs the packages of `webapp/tests/e2e` and Chromium, and runs the project with `E2E_BASE_URL` set to the URL.
- The workflow uploads `playwright-report` and `test-results` as artifacts, also when the test fails.
- The repository holds no signing key and no secret key. The keys of a running app come from the release pipeline.
- `deploy/main.bicep` has the parameters `turnstileSiteKey`, `turnstileSecretKey`, and `sessionSigningKey`. Each is an empty string by default. The secret key and the signing key are `@secure()`. `deploy/main.bicepparam` reads each from an environment variable with an empty default.
- The variable `humanCheckOn` is true when the site key and the secret key are not empty. It sets `Session__Required`. The template also sets `Session__SigningKey`, `HumanVerification__SiteKey`, and `HumanVerification__SecretKey`. With no keys, the human check stays off and the deploy still works.
- The workflow reads `TURNSTILE_SITE_KEY` from the variables and `TURNSTILE_SECRET_KEY` from the secrets of the environment `production`.
- The step "Keep the session signing key that Azure has" runs before the deploy of the Bicep file. It reads `Session__SigningKey` from the web app. When the key has fewer than 32 characters, it makes a new one with `openssl rand -hex 32`. It masks the key in the log and gives it to the deploy as `SESSION_SIGNING_KEY`. The key stays the same between deploys.
- The session cookie `nf_session` is `HttpOnly` and `SameSite=Strict`, and is limited to `/api`. A script cannot read it.
- `webapp/tests/snapshots` is a private pnpm project with Node and TypeScript. It makes pictures of the pages for a reviewer. `pnpm snapshots` takes one of the options `--check`, `--stale`, `--diff`, or `--all`.
- `pages.ts` lists the pages `list`, `paging-busy`, `loading`, `empty`, `error`, `story-without-link`, `comments-expanded`, and `author`. The page `list` has the route `/` and is ready when the tenth row shows. A capture is one page at the widths 360 px and 1100 px in the themes light and dark.
- `capture.ts` starts the fake Hacker News server on port 4320 and the API on port 4321, or on `FAKE_HN_PORT` and `E2E_API_PORT`. The ports differ from the ports of `webapp/tests/e2e`. It opens Chromium with English, UTC, a fixed clock, and reduced motion, and writes PNG files to `docs/screens`. The web build must exist.
- `sources.ts` lists the source files of each page, and the app files that draw no page, with a reason. `sources.test.ts` fails when an app file is in no list. Update the lists when a file moves.
- `hash.ts` hashes the source files of a page. A line ending does not change the hash. `docs/screens/manifest.json` holds the hash of each picture. A page is stale when its hash changed or its picture is missing.
- `--check` exits with 1 when a page is stale. `--stale` captures the stale pages and `--all` captures every page. `--diff` captures every page into `webapp/tests/snapshots/tmp/diff`, compares each picture with pixelmatch, and prints a Markdown table.
- The CI job `snapshots` builds the web app and runs `pnpm test` in `webapp/tests/snapshots`. It does not compare pixels.

### Resilience of web service calls

- `AddJsonHttpClient` adds the standard resilience handler (`Microsoft.Extensions.Http.Resilience`) to each client. The values are set in one place, in `HttpClientServiceCollectionExtensions`. A test can change them through the optional `tuneResilience` callback.
- Time-out of one attempt: 3 seconds. Time-out of the whole request: 10 seconds.
- Retry: at most 3 retries (4 attempts) with exponential back-off and jitter. The first delay is 500 ms.
- Circuit breaker: it opens at a failure ratio of 0.5 in a sampling time of 30 seconds with at least 10 calls. It stays open for 30 seconds. While it is open, the handler gets no call.
- The parameter `retryUnsafeMethods` is false for a service where a retry does harm. The client then does not retry a POST.
- `JsonHttpClient` reads a body for at most the time-out of the whole request. A body that stalls gives a `NewsFeedException` and one warning. A stalled body does not block a later call.

### Mutation tests

- Stryker JS mutates the files in `mutate` in `webapp/stryker.config.mjs`. A new logic file joins the list in its own task. The list holds `src/app/core/i18n/language.service.ts`, `src/app/core/theme.service.ts`, `src/app/core/stored-value.ts`, `src/app/features/authors/data/author-query.ts`, `src/app/features/authors/data/author.store.ts`, `src/app/features/authors/data/authors-api-client.ts`, and `src/app/features/stories/data/poll-shares.ts`.
- Run `pnpm mutation` in `webapp`. `webapp/scripts/mutation.mjs` runs Stryker for each listed file with the spec of that file. It skips a file with no spec or not in the list. It keeps one cache and one HTML report for each file.
- Thresholds: break below 60%, warn below 80%, good above 90%.
- A surviving mutant means a weak test. We fix the test, not the threshold.
- The CI job `mutation-web` runs only when the owner starts `ci.yml` by hand with the input `mutation` set. It uploads the HTML reports. A PR never runs it.
- `.stryker-cache`, `reports`, and the Stryker temp folder stay out of Git.

### Mutation tests for .NET

- Stryker.NET mutates the service projects in the list of `mutation-dotnet.mjs`: `NewsFeed.Managers.Feed.Service` and `NewsFeed.Accessors.Stories.Service`. The tool `dotnet-stryker` is pinned in `backend/.config/dotnet-tools.json`.
- `backend/stryker-config.json` mutates `**/*.cs`. It leaves out `**/Extensions/**`, `**/*Options.cs`, `**/*Exception.cs`, `**/Tests/**`, `**/obj/**`, and `**/bin/**`.
- Thresholds: break below 60%, warn below 80%, good above 90%. The reporters are `html`, `json`, and `progress`.
- `backend/scripts/mutation-dotnet.mjs` restores the tool. It runs Stryker once for each row of its list, in `backend/<folder>/Tests`. A row names a test folder and a service project. It passes its arguments to Stryker. It writes the reports to `StrykerOutput/<project>`. It runs every row and exits with 1 if one row failed.
- Only `Managers/Feed` and `Accessors/Stories` have a row. The Cache, Log and HackerNewsClient projects have tests but no row.
- A surviving mutant means a weak test. We fix the test, not the threshold.
- The CI job `mutation` runs only when the owner starts `ci.yml` by hand with the input `mutation` set. It uploads the HTML reports as `mutation-reports`. A PR never runs it.
- When `Session:Required` is true, `HumanSessionMiddleware` answers `403` to each request under `/api/v1/stories` or `/api/v1/authors` that has no valid session cookie, and does not call the next step. A valid cookie is renewed when less than half of its lifetime is left. The session endpoint and the static files need no session. When `Session:Required` is false, the middleware passes every request on, except `/api/v1/session`, which it answers itself. It sets no cookie.

## Runtime view

Each flow has one sequence diagram. GitHub shows the Mermaid diagrams.

| Flow                          | Diagram                                                          |
| ----------------------------- | ---------------------------------------------------------------- |
| Load a page of stories        | [01-load-stories.md](sequences/01-load-stories.md)               |
| Open a session (human check)  | [04-open-a-session.md](sequences/04-open-a-session.md)           |
| Load the comments of a story  | [02-load-comments.md](sequences/02-load-comments.md)             |
| Warm up the cache at start    | [03-warm-up.md](sequences/03-warm-up.md)                         |
| Load an author profile        | [05-load-author.md](sequences/05-load-author.md)                 |
| Load a page of author stories | [06-load-author-stories.md](sequences/06-load-author-stories.md) |

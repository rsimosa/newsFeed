import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { Component, ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { RETRY_DELAY_MS } from '../../../core/http/api-config';
import { StoriesResponse } from '../../stories/data/stories.models';
import { AuthorProfile } from './author.models';
import { AuthorStore } from './author.store';

@Component({ template: '', providers: [AuthorStore] })
class Host {}

function profile(id = 'pg'): AuthorProfile {
  return {
    id,
    created: '2006-01-01T00:00:00Z',
    karma: 5,
    submittedCount: 2,
    updatedAt: '2026-01-01T00:00:00Z',
    isStale: false,
  };
}

function page(title: string, pageNumber = 1): StoriesResponse {
  return {
    items: [
      {
        id: '1',
        rank: 1,
        title,
        url: null,
        author: 'pg',
        time: '2026-01-01T00:00:00Z',
        points: 1,
        commentCount: 0,
        discussionUrl: 'd',
        text: null,
        isTrending: false,
        type: 'Story',
        poll: null,
      },
    ],
    total: 1,
    page: pageNumber,
    pageSize: 10,
    pageCount: 1,
    updatedAt: '2026-01-01T00:00:00Z',
    isStale: false,
  };
}

describe('AuthorStore', () => {
  let http: HttpTestingController;
  let router: Router;
  let harness: RouterTestingHarness;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'authors/:id', component: Host },
          { path: 'authors', component: Host },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RETRY_DELAY_MS, useValue: 0 },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  async function start(url = '/authors/pg'): Promise<AuthorStore> {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, Host);
    const store = harness.routeDebugElement!.injector.get(AuthorStore);
    TestBed.tick();
    return store;
  }

  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  function profileRequest(id = 'pg'): TestRequest {
    return http.expectOne('/api/v1/authors/' + id);
  }

  function storiesRequests(): TestRequest[] {
    return http.match((r) => r.url.endsWith('/stories'));
  }

  function storiesRequest(): TestRequest {
    const found = storiesRequests();
    expect(found).toHaveLength(1);
    return found[0];
  }

  async function loadAll(store: AuthorStore): Promise<void> {
    profileRequest().flush(profile());
    storiesRequest().flush(page('first'));
    await settle();
    expect(store.status()).toBe('loaded');
    expect(store.result()?.items[0].title).toBe('first');
  }

  it('reads the id and the query from the URL', async () => {
    const store = await start('/authors/pg?page=2&search=rust');
    expect(store.id()).toBe('pg');
    expect(store.query()).toEqual({ page: 2, pageSize: 10, search: 'rust' });
    expect(store.searchText()).toBe('rust');
    profileRequest();
    const req = storiesRequest();
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('pageSize')).toBe('10');
    expect(req.request.params.get('search')).toBe('rust');
    req.flush(page('x'));
    http.match(() => true);
  });

  it('gives an empty id when the route has no id parameter', async () => {
    const store = await start('/authors');
    expect(store.id()).toBe('');
    profileRequest('').flush(profile(''));
    storiesRequest().flush(page('x'));
    await settle();
  });

  it('loads the profile and the first page', async () => {
    const store = await start();
    expect(store.status()).toBe('loading');
    expect(store.listStatus()).toBe('loading');
    expect(store.profile()).toBeUndefined();
    expect(store.result()).toBeUndefined();
    expect(store.refreshing()).toBe(false);
    await loadAll(store);
    expect(store.profile()?.karma).toBe(5);
    expect(store.listStatus()).toBe('loaded');
    expect(store.result()?.items[0].title).toBe('first');
    expect(store.error()).toBeUndefined();
  });

  it('keeps the profile when the page changes', async () => {
    const store = await start();
    await loadAll(store);
    store.goToPage(2);
    await vi.waitFor(() => expect(router.url).toBe('/authors/pg?page=2'));
    TestBed.tick();
    expect(store.profile()?.id).toBe('pg');
    expect(store.result()?.items[0].title).toBe('first');
    expect(store.refreshing()).toBe(true);
    expect(store.listStatus()).toBe('loaded');
    expect(router.lastSuccessfulNavigation()?.extras.replaceUrl).toBe(false);
    const req = storiesRequest();
    expect(req.request.params.get('page')).toBe('2');
    http.expectNone('/api/v1/authors/pg');
    req.flush(page('second', 2));
    await settle();
    expect(store.result()?.items[0].title).toBe('second');
    expect(store.refreshing()).toBe(false);
  });

  it('searches after 300 ms, goes to page 1 and replaces the history entry', async () => {
    const store = await start('/authors/pg?page=3');
    profileRequest().flush(profile());
    storiesRequest().flush(page('x', 3));
    await settle();
    vi.useFakeTimers();
    store.setSearch('r');
    store.setSearch('rust');
    expect(store.searchText()).toBe('rust');
    await vi.advanceTimersByTimeAsync(299);
    expect(router.url).toBe('/authors/pg?page=3');
    await vi.advanceTimersByTimeAsync(1);
    vi.useRealTimers();
    await vi.waitFor(() => expect(router.url).toBe('/authors/pg?search=rust'));
    TestBed.tick();
    const nav = router.lastSuccessfulNavigation();
    expect(nav?.extras.replaceUrl).toBe(true);
    const req = storiesRequest();
    expect(req.request.params.get('search')).toBe('rust');
    expect(req.request.params.has('page') && req.request.params.get('page')).toBe('1');
    http.expectNone('/api/v1/authors/pg');
    req.flush(page('y'));
  });

  it('does not navigate when the text equals the search in the URL', async () => {
    const store = await start('/authors/pg?page=3&search=rust');
    profileRequest().flush(profile());
    storiesRequest().flush(page('x', 3));
    await settle();
    vi.useFakeTimers();
    try {
      store.setSearch('rust');
      await vi.advanceTimersByTimeAsync(400);
    } finally {
      vi.useRealTimers();
    }
    await settle();
    expect(router.url).toBe('/authors/pg?page=3&search=rust');
  });

  it('loads a new profile and drops the rows when the id changes', async () => {
    const store = await start();
    await loadAll(store);
    await harness.navigateByUrl('/authors/other', Host);
    TestBed.tick();
    expect(store.id()).toBe('other');
    expect(store.result()).toBeUndefined();
    expect(store.profile()).toBeUndefined();
    profileRequest('other').flush(profile('other'));
    storiesRequest().flush(page('other rows'));
    await settle();
    expect(store.profile()?.id).toBe('other');
    expect(store.result()?.items[0].title).toBe('other rows');
  });

  it('gives notFound for an unknown author', async () => {
    const store = await start('/authors/nobody');
    profileRequest('nobody').flush('x', { status: 404, statusText: 'no' });
    storiesRequest().flush('x', { status: 404, statusText: 'no' });
    await settle();
    expect(store.status()).toBe('error');
    expect(store.profile()).toBeUndefined();
    expect(store.error()?.kind).toBe('notFound');
  });

  it('clears the rows when a later page fails', async () => {
    const store = await start();
    await loadAll(store);
    store.goToPage(2);
    await vi.waitFor(() => expect(router.url).toBe('/authors/pg?page=2'));
    TestBed.tick();
    storiesRequest().flush('x', { status: 500, statusText: 'x' });
    await settle();
    expect(store.result()).toBeUndefined();
    expect(store.listStatus()).toBe('error');
    expect(store.refreshing()).toBe(false);
    expect(store.status()).toBe('loaded');
  });

  it('gives the profile error when only the profile fails', async () => {
    const store = await start();
    profileRequest().flush('x', { status: 404, statusText: 'no' });
    storiesRequest().flush(page('x'));
    await settle();
    expect(store.status()).toBe('error');
    expect(store.listStatus()).toBe('loaded');
    expect(store.error()?.kind).toBe('notFound');
  });

  it('gives the stories error when only the stories fail', async () => {
    const store = await start();
    profileRequest().flush(profile());
    const headers = new HttpHeaders().set('Retry-After', '4');
    storiesRequest().flush('x', { status: 429, statusText: 'x', headers });
    await settle();
    expect(store.status()).toBe('loaded');
    expect(store.listStatus()).toBe('error');
    expect(store.result()).toBeUndefined();
    expect(store.error()).toEqual({ kind: 'rateLimited', retryAfterSeconds: 4 });
  });

  it('reloads both resources on retry', async () => {
    const store = await start();
    profileRequest().flush('x', { status: 500, statusText: 'x' });
    storiesRequest().flush('x', { status: 500, statusText: 'x' });
    await settle();
    expect(store.error()?.kind).toBe('unknown');
    store.retry();
    TestBed.tick();
    profileRequest().flush(profile());
    storiesRequest().flush(page('again'));
    await settle();
    expect(store.error()).toBeUndefined();
    expect(store.status()).toBe('loaded');
    expect(store.result()?.items[0].title).toBe('again');
  });
});

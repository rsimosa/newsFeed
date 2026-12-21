import { Location } from '@angular/common';
import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { fakeStorage } from '../../../testing/fake-storage';
import { RETRY_DELAY_MS } from '../../../core/http/api-config';
import { StoriesResponse } from './stories.models';
import { StoriesStore } from './stories.store';

function page(title: string, pageNumber = 1): StoriesResponse {
  return {
    items: [
      {
        id: '1',
        rank: 1,
        title,
        url: null,
        author: 'a',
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

describe('StoriesStore', () => {
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    vi.stubGlobal('sessionStorage', fakeStorage());
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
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
    vi.unstubAllGlobals();
  });

  async function start(url = '/'): Promise<StoriesStore> {
    await router.navigateByUrl(url);
    const store = TestBed.inject(StoriesStore);
    TestBed.tick();
    return store;
  }

  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  async function go(url: string): Promise<void> {
    await router.navigateByUrl(url);
    TestBed.tick();
  }

  function request(search?: string | null): TestRequest {
    return http.expectOne((r) => search === undefined || r.params.get('search') === search);
  }

  async function failRequest(status: number, headers = new HttpHeaders()): Promise<void> {
    const attempts = [0, 502, 503, 504].includes(status) ? 3 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const pending = await vi.waitFor(() => request(null));
      pending.flush('x', { status, statusText: 'err', headers });
    }
  }

  it('loads a page', async () => {
    const store = await start('/');
    expect(store.status()).toBe('loading');
    expect(store.refreshing()).toBe(false);
    expect(store.updatedAt()).toBeUndefined();
    expect(store.isStale()).toBe(false);
    request(null).flush(page('first'));
    await settle();
    expect(store.status()).toBe('loaded');
    expect(store.refreshing()).toBe(false);
    expect(store.result()?.items[0].title).toBe('first');
    expect(store.error()).toBeUndefined();
    expect(store.updatedAt()).toBe('2026-01-01T00:00:00Z');
  });

  it('reports a stale page', async () => {
    const store = await start('/');
    request(null).flush({ ...page('old'), isStale: true });
    await settle();
    expect(store.isStale()).toBe(true);
  });

  it('keeps the old rows while a new page loads', async () => {
    const store = await start('/');
    request(null).flush(page('old'));
    await settle();
    expect(store.result()?.items[0].title).toBe('old');
    store.goToPage(2);
    await vi.waitFor(() => expect(router.url).toBe('/?page=2'));
    TestBed.tick();
    expect(store.result()?.items[0].title).toBe('old');
    expect(store.refreshing()).toBe(true);
    expect(store.status()).toBe('loaded');
    http.expectOne(() => true).flush(page('new', 2));
    await settle();
    expect(store.result()?.items[0].title).toBe('new');
    expect(store.refreshing()).toBe(false);
    expect(store.status()).toBe('loaded');
  });

  it('clears the rows when a later page fails', async () => {
    const store = await start('/');
    request(null).flush(page('old'));
    await settle();
    expect(store.result()?.items[0].title).toBe('old');
    await go('/?page=2');
    http.expectOne(() => true).flush('x', { status: 500, statusText: 'err' });
    await settle();
    expect(store.status()).toBe('error');
    expect(store.result()).toBeUndefined();
    expect(store.refreshing()).toBe(false);
  });

  it('is empty only when a loaded page has no stories', async () => {
    const store = await start('/');
    expect(store.isEmpty()).toBe(false);
    request(null).flush({ ...page('x'), items: [], total: 0, pageCount: 0 });
    await settle();
    expect(store.isEmpty()).toBe(true);
  });

  it('keeps the empty state while a reload keeps the old empty page', async () => {
    const store = await start('/');
    request(null).flush({ ...page('x'), items: [], total: 0, pageCount: 0 });
    await settle();
    store.retry();
    TestBed.tick();
    expect(store.status()).toBe('loaded');
    expect(store.refreshing()).toBe(true);
    expect(store.isEmpty()).toBe(true);
    request(null).flush({ ...page('x'), items: [], total: 0, pageCount: 0 });
    await settle();
  });

  it('does not navigate when the typed text equals the URL search', async () => {
    const store = await start('/?search=rust');
    http.expectOne(() => true).flush(page('x'));
    await settle();
    const navigate = vi.spyOn(router, 'navigate');
    vi.useFakeTimers();
    store.setSearch('rust');
    vi.advanceTimersByTime(300);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('replaces the history entry for typing and adds one for sort and filter', async () => {
    const store = await start('/');
    http.expectOne(() => true).flush(page('x'));
    await settle();
    const navigate = vi.spyOn(router, 'navigate');
    vi.useFakeTimers();
    store.setSearch('go');
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    store.setSort('comments');
    store.setHasLink(true);
    store.setFeed('Job');
    store.setTrending(true);
    store.goToPage(2);
    const replaceFlags = navigate.mock.calls.map(([, extras]) => extras?.replaceUrl);
    expect(replaceFlags).toEqual([true, false, false, false, false, false]);
  });

  it('cancels the request in flight when the query changes', async () => {
    const store = await start('/?search=a');
    const first = request('a');
    await go('/?search=b');
    expect(first.cancelled).toBe(true);
    request('b').flush(page('second'));
    await settle();
    expect(store.result()?.items[0].title).toBe('second');
    expect(store.status()).toBe('loaded');
  });

  it('searches once after 300 ms and resets the page', async () => {
    const store = await start('/?page=4');
    http.expectOne(() => true).flush(page('x', 4));
    await settle();
    vi.useFakeTimers();
    store.setSearch('r');
    vi.advanceTimersByTime(100);
    store.setSearch('ru');
    vi.advanceTimersByTime(100);
    store.setSearch('rust');
    expect(store.searchText()).toBe('rust');
    vi.advanceTimersByTime(299);
    expect(router.url).toBe('/?page=4');
    vi.advanceTimersByTime(1);
    await vi.waitFor(() => expect(router.url).toBe('/?search=rust'));
    vi.useRealTimers();
    TestBed.tick();
    expect(store.query()).toEqual({
      page: 1,
      pageSize: 10,
      search: 'rust',
      sort: 'rank',
      hasLink: false,
      feed: 'Top',
      trending: false,
      type: null,
    });
    expect(store.searchText()).toBe('rust');
    request('rust').flush(page('rust'));
    await settle();
  });

  it('follows the URL', async () => {
    const store = await start('/?search=rust&page=2&sort=points&hasLink=true');
    expect(store.query()).toEqual({
      page: 2,
      pageSize: 10,
      search: 'rust',
      sort: 'points',
      hasLink: true,
      feed: 'Top',
      trending: false,
      type: null,
    });
    expect(store.searchText()).toBe('rust');
    http.expectOne(() => true).flush(page('x', 2));
    await settle();
    store.goToPage(3);
    await vi.waitFor(() => expect(router.url).toContain('page=3'));
    expect(router.url).toBe('/?search=rust&page=3&sort=points&hasLink=true');
    TestBed.tick();
    http.expectOne(() => true).flush(page('y', 3));
    await settle();
    await go('/');
    expect(store.query().page).toBe(1);
    http.expectOne(() => true).flush(page('z'));
    await settle();
  });

  it('keeps the URL query empty for default values', async () => {
    const store = await start('/?page=2');
    http.expectOne(() => true).flush(page('x', 2));
    await settle();
    store.goToPage(1);
    await vi.waitFor(() => expect(router.url).toBe('/'));
    TestBed.tick();
    http.expectOne(() => true).flush(page('y'));
    await settle();
  });

  it('maps a failed request to the error with its Retry-After', async () => {
    const store = await start('/');
    await failRequest(503, new HttpHeaders().set('Retry-After', '12'));
    await settle();
    expect(store.status()).toBe('error');
    expect(store.error()).toEqual({ kind: 'unavailable', retryAfterSeconds: 12 });
    expect(store.result()).toBeUndefined();
  });

  it('fetches the page again when it retries', async () => {
    const store = await start('/');
    request(null).flush(page('x'));
    await settle();
    expect(store.result()?.items[0].title).toBe('x');
    store.retry();
    TestBed.tick();
    request(null).flush(page('again'));
    await settle();
    expect(store.result()?.items[0].title).toBe('again');
  });

  it('retries after an error and clears the error', async () => {
    const store = await start('/');
    await failRequest(503);
    await settle();
    expect(store.status()).toBe('error');
    store.retry();
    TestBed.tick();
    request(null).flush(page('again'));
    await settle();
    expect(store.status()).toBe('loaded');
    expect(store.error()).toBeUndefined();
    expect(store.result()?.items[0].title).toBe('again');
  });

  it.each([
    ['sort', (store: StoriesStore) => store.setSort('points'), '/?sort=points'],
    ['link filter', (store: StoriesStore) => store.setHasLink(true), '/?hasLink=true'],
    ['feed', (store: StoriesStore) => store.setFeed('Job'), '/?feed=job'],
    ['trending', (store: StoriesStore) => store.setTrending(true), '/?trending=true'],
    ['type', (store: StoriesStore) => store.setType('Poll'), '/?type=poll'],
  ])('resets the page when the %s changes', async (_name, change, url) => {
    const store = await start('/?page=3');
    http.expectOne(() => true).flush(page('x', 3));
    await settle();
    change(store);
    await vi.waitFor(() => expect(router.url).toBe(url));
    TestBed.tick();
    expect(store.query().page).toBe(1);
    http.expectOne(() => true).flush(page('y'));
    await settle();
  });

  it('reads the feed and trending from the URL and sends them to the API', async () => {
    const store = await start('/?feed=job&trending=true');
    expect(store.query().feed).toBe('Job');
    const req = http.expectOne((r) => r.params.get('feed') === 'Job');
    expect(req.request.params.get('trending')).toBe('true');
    req.flush(page('x'));
    await settle();
  });

  it('does not load while it is paused, and loads when it resumes', async () => {
    const store = await start('/');
    request(null).flush(page('old'));
    await settle();
    expect(store.result()?.items[0].title).toBe('old');
    store.paused.set(true);
    await go('/?page=2');
    http.expectNone(() => true);
    expect(store.result()?.items[0].title).toBe('old');
    store.paused.set(false);
    TestBed.tick();
    http.expectOne(() => true).flush(page('new', 2));
    await settle();
    expect(store.result()?.items[0].title).toBe('new');
  });

  it('starts paused on an author path, and loads nothing', async () => {
    TestBed.inject(Location).go('/authors/ada');
    const store = TestBed.inject(StoriesStore);
    TestBed.tick();
    expect(store.paused()).toBe(true);
    http.expectNone(() => true);
  });

  it('does not start paused on another path', () => {
    TestBed.inject(Location).go('/authorsx');
    expect(TestBed.inject(StoriesStore).paused()).toBe(false);
  });

  it('is empty when a loaded page has no stories', async () => {
    const store = await start();
    request().flush({ ...page('x'), items: [], total: 0, pageCount: 0 });
    await settle();
    expect(store.status()).toBe('loaded');
    expect(store.isEmpty()).toBe(true);
  });

  it('reads the page from the URL and sends it to the API', async () => {
    const store = await start('/?page=3');
    expect(store.query()).toEqual({
      page: 3,
      pageSize: 10,
      search: '',
      sort: 'rank',
      hasLink: false,
      feed: 'Top',
      trending: false,
      type: null,
    });
    const req = http.expectOne('/api/v1/stories?page=3&pageSize=10&sort=Rank&feed=Top');
    req.flush(page('x', 3));
    await settle();
    expect(store.result()?.page).toBe(3);
  });

  it('adds a history entry when it goes to a page', async () => {
    const store = await start();
    request().flush(page('x'));
    await settle();
    const navigate = vi.spyOn(router, 'navigate');
    store.goToPage(2);
    expect(navigate.mock.calls[0][1]?.replaceUrl).toBeFalsy();
    await vi.waitFor(() => expect(router.url).toBe('/?page=2'));
    TestBed.tick();
    request().flush(page('y', 2));
    await settle();
  });

  it('reads the search from the URL, shows it, and sends it to the API', async () => {
    const store = await start('/?search=rust&page=2');
    expect(store.searchText()).toBe('rust');
    http
      .expectOne('/api/v1/stories?page=2&pageSize=10&sort=Rank&feed=Top&search=rust')
      .flush(page('x', 2));
    await settle();
    expect(store.result()?.page).toBe(2);
  });

  it('shows the new search when the URL changes', async () => {
    const store = await start('/?search=a');
    request().flush(page('x'));
    await settle();
    await go('/?search=b');
    expect(store.searchText()).toBe('b');
    request().flush(page('y'));
    await settle();
  });

  it('searches once after 300 ms, resets the page, and replaces the history entry', async () => {
    const store = await start('/?page=4');
    request().flush(page('x', 4));
    await settle();
    const navigate = vi.spyOn(router, 'navigate');
    vi.useFakeTimers();
    store.setSearch('r');
    vi.advanceTimersByTime(100);
    store.setSearch('ru');
    vi.advanceTimersByTime(100);
    store.setSearch('rust');
    expect(store.searchText()).toBe('rust');
    vi.advanceTimersByTime(299);
    expect(router.url).toBe('/?page=4');
    vi.advanceTimersByTime(1);
    await vi.waitFor(() => expect(router.url).toBe('/?search=rust'));
    vi.useRealTimers();
    TestBed.tick();
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate.mock.calls[0][1]?.replaceUrl).toBe(true);
    expect(store.query().page).toBe(1);
    http
      .expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top&search=rust')
      .flush(page('rust'));
    await settle();
  });

  it('cancels the request in flight when the page changes', async () => {
    const store = await start('/?page=2');
    const first = request();
    await go('/?page=3');
    expect(first.cancelled).toBe(true);
    request().flush(page('third', 3));
    await settle();
    expect(store.result()?.items[0].title).toBe('third');
    expect(store.status()).toBe('loaded');
  });

  it('keeps the URL query empty for the first page', async () => {
    const store = await start('/?page=2');
    request().flush(page('x', 2));
    await settle();
    store.goToPage(1);
    await vi.waitFor(() => expect(router.url).toBe('/'));
    TestBed.tick();
    request().flush(page('y'));
    await settle();
  });

  it('goes to page 1 of the feed when the feed changes', async () => {
    const store = await start('/?page=3');
    request().flush(page('x', 3));
    await settle();
    store.setFeed('Job');
    await vi.waitFor(() => expect(router.url).toBe('/?feed=job'));
    TestBed.tick();
    expect(store.query()).toEqual({
      page: 1,
      pageSize: 10,
      search: '',
      sort: 'rank',
      hasLink: false,
      feed: 'Job',
      trending: false,
      type: null,
    });
    http.expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Job').flush(page('y'));
    await settle();
  });

  it('goes to page 1 when Trending changes and keeps it when the feed changes', async () => {
    const store = await start('/?page=3');
    request().flush(page('x', 3));
    await settle();
    store.setTrending(true);
    await vi.waitFor(() => expect(router.url).toBe('/?trending=true'));
    TestBed.tick();
    http
      .expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top&trending=true')
      .flush(page('y'));
    await settle();
    store.setFeed('Job');
    await vi.waitFor(() => expect(router.url).toBe('/?feed=job&trending=true'));
    TestBed.tick();
    http
      .expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Job&trending=true')
      .flush(page('z'));
    await settle();
    store.setTrending(false);
    await vi.waitFor(() => expect(router.url).toBe('/?feed=job'));
    TestBed.tick();
    http.expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Job').flush(page('w'));
    await settle();
  });

  it('writes type=poll, sends type=Poll, and drops the type when the feed becomes Job', async () => {
    const store = await start('/?page=3');
    request().flush(page('x', 3));
    await settle();
    store.setType('Poll');
    await vi.waitFor(() => expect(router.url).toBe('/?type=poll'));
    TestBed.tick();
    http
      .expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top&type=Poll')
      .flush(page('y'));
    await settle();
    store.setFeed('Job');
    await vi.waitFor(() => expect(router.url).toBe('/?feed=job'));
    TestBed.tick();
    expect(store.query().type).toBeNull();
    http.expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Job').flush(page('z'));
    await settle();
    store.setFeed('Top');
    await vi.waitFor(() => expect(router.url).toBe('/'));
    TestBed.tick();
    http.expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top').flush(page('w'));
    await settle();
  });

  it('removes the type from the URL when the feed is Job', async () => {
    await start('/?feed=job&type=poll');
    await vi.waitFor(() => expect(router.url).toBe('/?feed=job'));
    TestBed.tick();
    const [first, second] = http.match('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Job');
    expect(first.cancelled).toBe(true);
    second.flush(page('x'));
    await settle();
  });

  it('turns the type filter off with null', async () => {
    const store = await start('/?type=poll');
    request().flush(page('x'));
    await settle();
    store.setType(null);
    await vi.waitFor(() => expect(router.url).toBe('/'));
    TestBed.tick();
    http.expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top').flush(page('y'));
    await settle();
  });

  it('keeps the URL query empty for the top feed', async () => {
    const store = await start('/?feed=best');
    request().flush(page('x'));
    await settle();
    store.setFeed('Top');
    await vi.waitFor(() => expect(router.url).toBe('/'));
    TestBed.tick();
    request().flush(page('y'));
    await settle();
  });
});

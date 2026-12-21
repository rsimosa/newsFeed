import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fakeStorage } from '../../../testing/fake-storage';
import { StoriesApiClient } from './stories-api-client';
import { DEFAULT_QUERY, StoriesResponse } from './stories.models';

const PAGES_KEY = 'newsfeed.pages';
const BASE = Date.parse('2026-06-01T12:00:00Z');
const URL_PATH = '/api/v1/stories';

const RESPONSE: StoriesResponse = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 10,
  pageCount: 0,
  updatedAt: '2026-06-01T12:00:00Z',
  isStale: false,
};

function response(updatedAt: string, title = 'first'): StoriesResponse {
  return {
    items: [
      {
        id: '1',
        rank: 1,
        title,
        url: null,
        author: 'a',
        time: '2026-06-01T11:00:00Z',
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
    page: 1,
    pageSize: 10,
    pageCount: 1,
    updatedAt,
    isStale: false,
  };
}

describe('StoriesApiClient', () => {
  let api: StoriesApiClient;
  let http: HttpTestingController;
  let storage: Storage;

  function setup(): void {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(StoriesApiClient);
    http = TestBed.inject(HttpTestingController);
  }

  function load(query = DEFAULT_QUERY): { title: string | undefined } {
    const seen: { title: string | undefined } = { title: undefined };
    api.stories(query).subscribe((value) => (seen.title = value.items[0].title));
    return seen;
  }

  beforeEach(() => {
    storage = fakeStorage();
    vi.stubGlobal('sessionStorage', storage);
    vi.useFakeTimers();
    vi.setSystemTime(BASE);
    setup();
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('sends page, pageSize, sort and feed, and omits the filters by default', () => {
    load();
    const req = http.expectOne((r) => r.url === URL_PATH);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual(['feed', 'page', 'pageSize', 'sort']);
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('pageSize')).toBe('10');
    expect(req.request.params.get('sort')).toBe('Rank');
    expect(req.request.params.get('feed')).toBe('Top');
    req.flush(response(new Date(BASE).toISOString()));
  });

  it.each([
    ['rank', 'Rank'],
    ['newest', 'Newest'],
    ['points', 'Points'],
    ['comments', 'Comments'],
  ] as const)('sends the sort %s as %s', (sort, expected) => {
    load({ ...DEFAULT_QUERY, sort });
    const req = http.expectOne((r) => r.url === URL_PATH);
    expect(req.request.params.get('sort')).toBe(expected);
    req.flush(response(new Date(BASE).toISOString()));
  });

  it('sends search, trending and hasLink when they filter', () => {
    load({
      page: 2,
      pageSize: 10,
      search: 'rust',
      sort: 'comments',
      hasLink: true,
      feed: 'Job',
      trending: true,
      type: null,
    });
    const req = http.expectOne((r) => r.url === URL_PATH);
    const params = req.request.params;
    expect(params.get('search')).toBe('rust');
    expect(params.get('trending')).toBe('true');
    expect(params.get('hasLink')).toBe('true');
    expect(params.get('sort')).toBe('Comments');
    expect(params.get('feed')).toBe('Job');
    expect(params.get('page')).toBe('2');
    req.flush(response(new Date(BASE).toISOString()));
  });

  it('sends type=Poll only when the type filter is set', () => {
    load({ ...DEFAULT_QUERY, type: 'Poll' });
    const req = http.expectOne((r) => r.url === URL_PATH);
    expect(req.request.params.get('type')).toBe('Poll');
    req.flush(response(new Date(BASE).toISOString()));
  });

  it('keeps a page with the type filter apart from the same page without it', () => {
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
    load({ ...DEFAULT_QUERY, type: 'Poll' });
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
  });

  it('serves the same query from the cache without a request', () => {
    load();
    http
      .expectOne((r) => r.url === URL_PATH)
      .flush(response(new Date(BASE).toISOString(), 'cached'));
    const again = load();
    http.expectNone((r) => r.url === URL_PATH);
    expect(again.title).toBe('cached');
  });

  it('caches each query on its own', () => {
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
    load({ ...DEFAULT_QUERY, page: 2 });
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
  });

  it.each([
    ['5 minutes after updatedAt', 30_000, new Date(BASE).toISOString(), 299_000, 301_000],
    [
      '5 minutes after updatedAt to the millisecond',
      30_000,
      new Date(BASE).toISOString(),
      299_999,
      300_000,
    ],
    ['5 seconds when updatedAt is old', 0, new Date(BASE - 600_000).toISOString(), 4_900, 5_100],
    [
      '5 minutes with a 7-digit fraction in updatedAt',
      30_000,
      '2026-06-01T12:00:00.1234567Z',
      300_100,
      300_200,
    ],
  ])('keeps a page for %s', (_name, firstOffset, updatedAt, cachedOffset, expiredOffset) => {
    vi.setSystemTime(BASE + firstOffset);
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(updatedAt));
    vi.setSystemTime(BASE + cachedOffset);
    load();
    http.expectNone((r) => r.url === URL_PATH);
    vi.setSystemTime(BASE + expiredOffset);
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
  });

  it('forgets every page on clear', () => {
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
    api.clear();
    expect(JSON.parse(storage.getItem(PAGES_KEY)!)).toEqual([]);
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
  });

  it('shares the pages with a new client through sessionStorage', () => {
    load();
    http
      .expectOne((r) => r.url === URL_PATH)
      .flush(response(new Date(BASE).toISOString(), 'stored'));
    expect(storage.getItem(PAGES_KEY)).not.toBeNull();
    TestBed.resetTestingModule();
    setup();
    const again = load();
    http.expectNone((r) => r.url === URL_PATH);
    expect(again.title).toBe('stored');
  });

  it('keeps serving the memory cache when sessionStorage is full', () => {
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString(), 'kept'));
    const again = load();
    http.expectNone((r) => r.url === URL_PATH);
    expect(again.title).toBe('kept');
  });

  it('drops the oldest stored pages and tries once more when the write fails', () => {
    const write = storage.setItem.bind(storage);
    vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
      if ((JSON.parse(value) as unknown[]).length > 2) {
        throw new DOMException('full', 'QuotaExceededError');
      }
      write(key, value);
    });
    for (const page of [1, 2, 3, 4]) {
      load({ ...DEFAULT_QUERY, page });
      http
        .expectOne((r) => r.url === URL_PATH && r.params.get('page') === String(page))
        .flush(response(new Date(BASE).toISOString(), 'page ' + page));
    }
    const stored = JSON.parse(storage.getItem(PAGES_KEY)!) as [string, unknown][];
    expect(stored.map(([key]) => /page=(\d)/.exec(key)![1])).toEqual(['3', '4']);
    const first = load({ ...DEFAULT_QUERY, page: 1 });
    http.expectNone((r) => r.url === URL_PATH);
    expect(first.title).toBe('page 1');
  });

  it('ignores a broken value in sessionStorage', () => {
    storage.setItem(PAGES_KEY, '{not json');
    TestBed.resetTestingModule();
    setup();
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
  });

  describe('comments', () => {
    const COMMENTS_URL = '/api/v1/stories/1/comments';
    const FIVE_MINUTES = 300_000;
    const body = {
      items: [{ id: '9', author: 'ann', time: '2026-06-01T11:00:00Z', text: 'hi' }],
    };

    function loadComments(id = '1'): { count: number | undefined } {
      const seen: { count: number | undefined } = { count: undefined };
      api.comments(id).subscribe((value) => (seen.count = value.items.length));
      return seen;
    }

    it('gets the comments of a story', () => {
      const seen = loadComments();
      const req = http.expectOne(COMMENTS_URL);
      expect(req.request.method).toBe('GET');
      req.flush(body);
      expect(seen.count).toBe(1);
    });

    it('serves a second call within five minutes from the cache', () => {
      loadComments();
      http.expectOne(COMMENTS_URL).flush(body);
      vi.setSystemTime(BASE + FIVE_MINUTES - 1_000);
      const again = loadComments();
      http.expectNone(COMMENTS_URL);
      expect(again.count).toBe(1);
    });

    it('asks again at exactly five minutes', () => {
      loadComments();
      http.expectOne(COMMENTS_URL).flush(body);
      vi.setSystemTime(BASE + FIVE_MINUTES);
      loadComments();
      http.expectOne(COMMENTS_URL).flush(body);
    });

    it('asks again after five minutes', () => {
      loadComments();
      http.expectOne(COMMENTS_URL).flush(body);
      vi.setSystemTime(BASE + FIVE_MINUTES + 1_000);
      loadComments();
      http.expectOne(COMMENTS_URL).flush(body);
    });

    it('does not cache an error', () => {
      api.comments('1').subscribe({ error: () => undefined });
      http.expectOne(COMMENTS_URL).flush(null, { status: 503, statusText: 'x' });
      loadComments();
      http.expectOne(COMMENTS_URL).flush(body);
    });

    it('forgets the comments on clear', () => {
      loadComments();
      http.expectOne(COMMENTS_URL).flush(body);
      api.clear();
      loadComments();
      http.expectOne(COMMENTS_URL).flush(body);
    });

    it('moves a refreshed story to the newest place', () => {
      for (let n = 1; n <= 40; n++) {
        loadComments(`${n}`);
        http.expectOne(`/api/v1/stories/${n}/comments`).flush(body);
      }
      vi.setSystemTime(BASE + FIVE_MINUTES + 1_000);
      loadComments('1');
      http.expectOne(COMMENTS_URL).flush(body);
      loadComments('41');
      http.expectOne('/api/v1/stories/41/comments').flush(body);
      loadComments('1');
      http.expectNone(COMMENTS_URL);
    });

    it('keeps at most 40 stories and drops the oldest', () => {
      for (let n = 1; n <= 41; n++) {
        loadComments(`${n}`);
        http.expectOne(`/api/v1/stories/${n}/comments`).flush(body);
      }
      loadComments('41');
      http.expectNone('/api/v1/stories/41/comments');
      loadComments('2');
      http.expectNone('/api/v1/stories/2/comments');
      loadComments('1');
      http.expectOne(COMMENTS_URL).flush(body);
    });
  });

  it('drops a page that expired when a newer page is kept', () => {
    load();
    http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
    vi.setSystemTime(BASE + 300_000);
    load({ ...DEFAULT_QUERY, page: 2 });
    http
      .expectOne((r) => r.url === URL_PATH)
      .flush(response(new Date(BASE + 300_000).toISOString()));
    const stored = JSON.parse(storage.getItem(PAGES_KEY)!) as [string, unknown][];
    expect(stored).toHaveLength(1);
  });

  it('keeps at most 40 pages', () => {
    for (let page = 1; page <= 45; page++) {
      load({ ...DEFAULT_QUERY, page });
      http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
    }
    expect(JSON.parse(storage.getItem(PAGES_KEY)!)).toHaveLength(40);
  });

  describe('retry', () => {
    function fail(status: number): void {
      http.expectOne((r) => r.url === URL_PATH).flush('x', { status, statusText: 'x' });
    }

    it.each([
      ['a 503', (req: TestRequest) => req.flush('x', { status: 503, statusText: 'x' })],
      ['a network error', (req: TestRequest) => req.error(new ProgressEvent('error'))],
    ])('asks again after %s and gives the answer', async (_name, failWith) => {
      const seen = load();
      failWith(http.expectOne((r) => r.url === URL_PATH));
      await vi.advanceTimersByTimeAsync(400);
      http
        .expectOne((r) => r.url === URL_PATH)
        .flush(response(new Date(BASE).toISOString(), 'again'));
      expect(seen.title).toBe('again');
    });

    it('gives up after two more tries and shows the error', async () => {
      let status = 0;
      api
        .stories(DEFAULT_QUERY)
        .subscribe({ error: (e: { status: number }) => (status = e.status) });
      fail(503);
      await vi.advanceTimersByTimeAsync(400);
      fail(503);
      await vi.advanceTimersByTimeAsync(800);
      fail(503);
      expect(status).toBe(503);
    });

    it('waits twice as long before the second retry', async () => {
      load();
      fail(503);
      await vi.advanceTimersByTimeAsync(400);
      fail(503);
      await vi.advanceTimersByTimeAsync(700);
      http.expectNone((r) => r.url === URL_PATH);
      await vi.advanceTimersByTimeAsync(100);
      http.expectOne((r) => r.url === URL_PATH).flush(response(new Date(BASE).toISOString()));
    });

    it.each([429, 400, 404, 500])('does not ask again after a %i', (code) => {
      let status = 0;
      api
        .stories(DEFAULT_QUERY)
        .subscribe({ error: (e: { status: number }) => (status = e.status) });
      fail(code);
      expect(status).toBe(code);
    });
  });

  it('sends the page and the page size to /api/v1/stories', () => {
    let result: StoriesResponse | undefined;
    api.stories(DEFAULT_QUERY).subscribe((value) => (result = value));

    const req = http.expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top');
    expect(req.request.method).toBe('GET');
    req.flush(RESPONSE);

    expect(result).toEqual(RESPONSE);
  });

  it('sends the page of the query', () => {
    api.stories({ ...DEFAULT_QUERY, page: 3 }).subscribe();

    http.expectOne('/api/v1/stories?page=3&pageSize=10&sort=Rank&feed=Top').flush(RESPONSE);
  });

  it('sends the feed of the query', () => {
    api.stories({ ...DEFAULT_QUERY, feed: 'Job' }).subscribe();

    http.expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Job').flush(RESPONSE);
  });

  it('sends search only when it is not empty', () => {
    api.stories({ ...DEFAULT_QUERY, search: 'rust' }).subscribe();

    http
      .expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top&search=rust')
      .flush(RESPONSE);
  });

  it('sends hasLink only when it is on', () => {
    api.stories({ ...DEFAULT_QUERY, hasLink: true }).subscribe();

    http
      .expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top&hasLink=true')
      .flush(RESPONSE);
  });

  it('sends trending only when it is on', () => {
    api.stories({ ...DEFAULT_QUERY, trending: true }).subscribe();

    http
      .expectOne('/api/v1/stories?page=1&pageSize=10&sort=Rank&feed=Top&trending=true')
      .flush(RESPONSE);
  });
});

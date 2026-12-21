import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RETRY_DELAY_MS } from '../../../core/http/api-config';
import { StoriesResponse } from './stories.models';
import { StoriesStore } from './stories.store';

function page(title: string): StoriesResponse {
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
      },
    ],
    total: 1,
    page: 1,
    pageSize: 10,
    pageCount: 1,
    updatedAt: '2026-01-01T00:00:00Z',
    isStale: false,
  };
}

describe('StoriesStore', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RETRY_DELAY_MS, useValue: 0 },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function start(): StoriesStore {
    const store = TestBed.inject(StoriesStore);
    TestBed.tick();
    return store;
  }

  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
  }

  function request(): TestRequest {
    return http.expectOne(() => true);
  }

  async function failRequest(status: number, headers = new HttpHeaders()): Promise<void> {
    const attempts = [0, 502, 503, 504].includes(status) ? 3 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const pending = await vi.waitFor(() => request());
      pending.flush('x', { status, statusText: 'err', headers });
    }
  }

  it('loads a page', async () => {
    const store = start();
    expect(store.status()).toBe('loading');
    expect(store.isEmpty()).toBe(false);
    request().flush(page('first'));
    await settle();
    expect(store.status()).toBe('loaded');
    expect(store.result()?.items[0].title).toBe('first');
    expect(store.isEmpty()).toBe(false);
    expect(store.error()).toBeUndefined();
  });

  it('is empty when a loaded page has no stories', async () => {
    const store = start();
    request().flush({ ...page('x'), items: [], total: 0, pageCount: 0 });
    await settle();
    expect(store.status()).toBe('loaded');
    expect(store.isEmpty()).toBe(true);
  });

  it('maps a failed request to the error with its Retry-After', async () => {
    const store = start();
    await failRequest(503, new HttpHeaders().set('Retry-After', '12'));
    await settle();
    expect(store.status()).toBe('error');
    expect(store.error()).toEqual({ kind: 'unavailable', retryAfterSeconds: 12 });
    expect(store.result()).toBeUndefined();
  });

  it('retries after an error and clears the error', async () => {
    const store = start();
    await failRequest(503);
    await settle();
    expect(store.status()).toBe('error');
    store.retry();
    TestBed.tick();
    request().flush(page('again'));
    await settle();
    expect(store.status()).toBe('loaded');
    expect(store.error()).toBeUndefined();
    expect(store.result()?.items[0].title).toBe('again');
  });
});

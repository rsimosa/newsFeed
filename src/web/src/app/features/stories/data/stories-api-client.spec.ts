import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RETRY_DELAY_MS } from '../../../core/http/api-config';
import { StoriesApiClient } from './stories-api-client';
import { DEFAULT_QUERY, StoriesResponse } from './stories.models';

const RESPONSE: StoriesResponse = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 10,
  pageCount: 0,
  updatedAt: '2026-06-01T12:00:00Z',
  isStale: false,
};

describe('StoriesApiClient', () => {
  let api: StoriesApiClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RETRY_DELAY_MS, useValue: 0 },
      ],
    });
    api = TestBed.inject(StoriesApiClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends the page and the page size to /api/v1/stories', () => {
    let result: StoriesResponse | undefined;
    api.stories(DEFAULT_QUERY).subscribe((value) => (result = value));

    const req = http.expectOne('/api/v1/stories?page=1&pageSize=10&feed=Top');
    expect(req.request.method).toBe('GET');
    req.flush(RESPONSE);

    expect(result).toEqual(RESPONSE);
  });

  it('sends the page of the query', () => {
    api.stories({ ...DEFAULT_QUERY, page: 3 }).subscribe();

    http.expectOne('/api/v1/stories?page=3&pageSize=10&feed=Top').flush(RESPONSE);
  });

  it('sends the feed of the query', () => {
    api.stories({ ...DEFAULT_QUERY, feed: 'Job' }).subscribe();

    http.expectOne('/api/v1/stories?page=1&pageSize=10&feed=Job').flush(RESPONSE);
  });
});

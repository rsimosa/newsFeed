import { HttpParams, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiClient } from './api-client';
import { RETRY_DELAY_MS } from './api-config';

describe('ApiClient', () => {
  let client: ApiClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RETRY_DELAY_MS, useValue: 0 },
      ],
    });
    client = TestBed.inject(ApiClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('puts the versioned base path before the path and sends the parameters', () => {
    client.get('/stories', new HttpParams().set('page', 2)).subscribe();

    http.expectOne('/api/v1/stories?page=2').flush({});
  });

  it.each([0, 502, 503, 504])('runs a request again after status %s', async (status) => {
    let result: unknown;
    client.get('/stories').subscribe((value) => (result = value));

    http.expectOne('/api/v1/stories').flush('', { status, statusText: 'x' });
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/stories').flush({ ok: true });

    expect(result).toEqual({ ok: true });
  });

  it('gives up after two retries', async () => {
    let failed = false;
    client.get('/stories').subscribe({ error: () => (failed = true) });

    for (let attempt = 0; attempt < 3; attempt++) {
      http.expectOne('/api/v1/stories').flush('', { status: 503, statusText: 'x' });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    expect(failed).toBe(true);
  });

  it('does not run a request again when the caller asks for no retries', () => {
    let failed = false;
    client.get('/stories/1/comments', undefined, 0).subscribe({ error: () => (failed = true) });

    http.expectOne('/api/v1/stories/1/comments').flush('', { status: 503, statusText: 'x' });

    expect(failed).toBe(true);
    http.expectNone('/api/v1/stories/1/comments');
  });

  it.each([400, 404, 429, 500])('does not run a request again after status %s', (status) => {
    let failed = false;
    client.get('/stories').subscribe({ error: () => (failed = true) });

    http.expectOne('/api/v1/stories').flush('', { status, statusText: 'x' });

    expect(failed).toBe(true);
    http.expectNone('/api/v1/stories');
  });

  it('puts the versioned base path before the path', () => {
    client.get('/stories').subscribe();

    http.expectOne('/api/v1/stories').flush({});
  });
});

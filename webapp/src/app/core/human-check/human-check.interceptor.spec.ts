import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HumanCheck } from './human-check';
import { humanCheckInterceptor } from './human-check.interceptor';

describe('humanCheckInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  const ensure = vi.fn();
  const renew = vi.fn();

  beforeEach(() => {
    ensure.mockReset().mockResolvedValue(undefined);
    renew.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([humanCheckInterceptor])),
        provideHttpClientTesting(),
        { provide: HumanCheck, useValue: { ensure, renew } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  afterEach(() => http.verify());

  it('waits for the session before an API call', async () => {
    let resolve: () => void = () => undefined;
    ensure.mockReturnValue(new Promise<void>((done) => (resolve = done)));
    client.get('/api/v1/stories').subscribe();
    http.expectNone('/api/v1/stories');

    resolve();
    await vi.waitFor(() => http.expectOne('/api/v1/stories').flush({}));
    expect(renew).not.toHaveBeenCalled();
  });

  it.each(['/api/v1/session', '/health'])('does not guard %s', (url) => {
    client.get(url).subscribe();
    http.expectOne(url).flush({});
    expect(ensure).not.toHaveBeenCalled();
  });

  it('opens a new session and sends the call once more after a 403', async () => {
    let body: unknown;
    client.get('/api/v1/stories').subscribe((value) => (body = value));
    const first = await vi.waitFor(() => http.expectOne('/api/v1/stories'));
    first.flush(null, { status: 403, statusText: 'Forbidden' });

    const second = await vi.waitFor(() => http.expectOne('/api/v1/stories'));
    second.flush({ ok: true });
    expect(renew).toHaveBeenCalledOnce();
    expect(body).toEqual({ ok: true });
  });

  it('gives up after a second 403', async () => {
    let status = 0;
    client
      .get('/api/v1/stories')
      .subscribe({ error: (e: { status: number }) => (status = e.status) });
    const first = await vi.waitFor(() => http.expectOne('/api/v1/stories'));
    first.flush(null, { status: 403, statusText: 'Forbidden' });
    const second = await vi.waitFor(() => http.expectOne('/api/v1/stories'));
    second.flush(null, { status: 403, statusText: 'Forbidden' });

    expect(status).toBe(403);
    expect(renew).toHaveBeenCalledOnce();
  });

  it('passes other errors through without a new session', async () => {
    let status = 0;
    client
      .get('/api/v1/stories')
      .subscribe({ error: (e: { status: number }) => (status = e.status) });
    const request = await vi.waitFor(() => http.expectOne('/api/v1/stories'));
    request.flush(null, { status: 429, statusText: 'Too Many' });

    expect(status).toBe(429);
    expect(renew).not.toHaveBeenCalled();
  });

  it('fails the call when the session cannot open', async () => {
    ensure.mockRejectedValue(new Error('no session'));
    let message = '';
    client.get('/api/v1/stories').subscribe({ error: (e: Error) => (message = e.message) });

    await vi.waitFor(() => expect(message).toBe('no session'));
    http.expectNone('/api/v1/stories');
  });
});

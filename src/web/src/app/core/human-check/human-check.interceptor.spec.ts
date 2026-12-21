import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HumanCheck } from './human-check';
import { humanCheckInterceptor } from './human-check.interceptor';

describe('humanCheckInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  const ensure = vi.fn();

  beforeEach(() => {
    ensure.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([humanCheckInterceptor])),
        provideHttpClientTesting(),
        { provide: HumanCheck, useValue: { ensure } },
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
  });

  it.each(['/api/v1/session', '/health'])('does not guard %s', (url) => {
    client.get(url).subscribe();
    http.expectOne(url).flush({});
    expect(ensure).not.toHaveBeenCalled();
  });

  it('fails the call when the session call fails', async () => {
    ensure.mockRejectedValue(new Error('no session'));
    let message = '';
    client.get('/api/v1/stories').subscribe({ error: (e: Error) => (message = e.message) });

    await vi.waitFor(() => expect(message).toBe('no session'));
    http.expectNone('/api/v1/stories');
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HumanCheck } from './human-check';

const SESSION = '/api/v1/session';

describe('HumanCheck', () => {
  let http: HttpTestingController;
  let check: HumanCheck;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    check = TestBed.inject(HumanCheck);
  });

  afterEach(() => http.verify());

  it('sends one session call and keeps the answer', async () => {
    const first = check.ensure();
    http.expectOne(SESSION).flush({ required: false });
    await first;
    await check.ensure();

    http.expectNone(SESSION);
  });

  it('shares one session call between calls that run together', async () => {
    const first = check.ensure();
    const second = check.ensure();
    http.expectOne(SESSION).flush({ required: false });

    await Promise.all([first, second]);
  });

  it('fails when the session call fails, and asks again on the next call', async () => {
    const failed = check.ensure();
    http.expectOne(SESSION).flush(null, { status: 500, statusText: 'Server Error' });
    await expect(failed).rejects.toMatchObject({ status: 500 });

    const again = check.ensure();
    http.expectOne(SESSION).flush({ required: false });
    await again;
  });
});

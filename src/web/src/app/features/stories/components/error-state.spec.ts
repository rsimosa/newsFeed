import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RETRY_DELAY_MS } from '../../../core/http/api-config';
import { fakeStorage } from '../../../testing/fake-storage';
import { translocoTesting } from '../../../testing/transloco-testing';
import { StoriesResponse } from '../data/stories.models';
import { StoriesStore } from '../data/stories.store';
import { ErrorState } from './error-state';

const NO_STORIES: StoriesResponse = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 10,
  pageCount: 0,
  updatedAt: '2026-01-01T00:00:00Z',
  isStale: false,
};

describe('ErrorState', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ErrorState>;
  let element: HTMLElement;

  async function settle(): Promise<void> {
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
  }

  async function fail(status: number, headers: Record<string, string> = {}): Promise<void> {
    fixture = TestBed.createComponent(ErrorState);
    element = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    const attempts = [0, 502, 503, 504].includes(status) ? 3 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const pending = await vi.waitFor(() => http.expectOne(() => true));
      pending.flush(null, { status, statusText: 'x', headers });
    }
    await settle();
  }

  const text = (): string => element.querySelector('.state')?.textContent ?? '';

  beforeEach(() => {
    vi.stubGlobal('sessionStorage', fakeStorage());
    TestBed.configureTestingModule({
      imports: [translocoTesting],
      providers: [
        provideRouter([]),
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

  it('shows the 503 text and a Retry button that loads the stories again', async () => {
    await fail(503);
    expect(text()).toContain('Stories are not available right now.');
    expect(text()).toContain('Try again in a moment.');
    element.querySelector('button')!.click();
    TestBed.tick();
    http.expectOne(() => true).flush(NO_STORIES);
    await settle();
    expect(TestBed.inject(StoriesStore).status()).toBe('loaded');
    expect(element.querySelector('.state')).toBeNull();
  });

  it('shows the wait from Retry-After', async () => {
    await fail(503, { 'Retry-After': '12' });
    expect(text()).toContain('Try again in 12 seconds');
  });

  it('shows the singular wait for one second', async () => {
    await fail(503, { 'Retry-After': '1' });
    expect(text()).toContain('Try again in 1 second');
    expect(text()).not.toContain('1 seconds');
  });

  it('shows the rate limit text for 429', async () => {
    await fail(429, { 'Retry-After': '30' });
    expect(text()).toContain('Too many requests.');
    expect(text()).toContain('Try again in 30 seconds');
  });

  it('shows the generic text for an unknown error, without a status code', async () => {
    await fail(500);
    expect(text()).toContain('Could not load stories.');
    expect(text()).toContain('Something went wrong. Check your connection and try again.');
    expect(text()).not.toMatch(/\d{3}|http/i);
  });

  it('keeps an empty live region while there is no error', async () => {
    fixture = TestBed.createComponent(ErrorState);
    fixture.detectChanges();
    http.expectOne(() => true).flush(NO_STORIES);
    await settle();
    const region = (fixture.nativeElement as HTMLElement).querySelector('[role=status]')!;
    expect(region.textContent!.trim()).toBe('');
  });
});

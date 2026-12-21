import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../../testing/transloco-testing';
import { StoriesStore } from './stories.store';
import { UpdatedTime } from './updated-time';

const SECOND_MS = 1000;

function setup(updatedAt: string | undefined) {
  const store = { updatedAt: signal<string | undefined>(updatedAt) };
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [{ provide: StoriesStore, useValue: store }],
  });
  return { store, updated: TestBed.inject(UpdatedTime) };
}

describe('UpdatedTime', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:01:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is empty when there is no update time', () => {
    const { updated } = setup(undefined);
    TestBed.tick();
    expect(updated.time()).toBe('');
  });

  it('counts up each second', () => {
    const { updated } = setup('2026-01-01T00:00:54Z');
    TestBed.tick();
    expect(updated.time()).toContain('6 sec');
    vi.advanceTimersByTime(SECOND_MS);
    TestBed.tick();
    expect(updated.time()).toContain('7 sec');
  });

  it('shows zero seconds when the server clock is ahead', () => {
    const { updated } = setup('2026-01-01T00:01:30Z');
    TestBed.tick();
    expect(updated.time()).toBe('in 0 sec.');
  });
});

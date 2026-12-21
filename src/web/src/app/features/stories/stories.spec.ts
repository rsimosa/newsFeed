import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../../core/http/api-error';
import { translocoTesting } from '../../testing/transloco-testing';
import { StoriesStore } from './data/stories.store';
import { StoriesStatus } from './data/stories.models';
import { Stories } from './stories';

function setup(status: StoriesStatus) {
  const store = {
    status: signal<StoriesStatus>(status),
    isEmpty: signal(false),
    error: signal<ApiError | undefined>(undefined),
    retry: vi.fn(),
  } satisfies Partial<StoriesStore>;
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [{ provide: StoriesStore, useValue: store }],
  });
  const fixture = TestBed.createComponent(Stories);
  return { fixture, store, element: fixture.nativeElement as HTMLElement };
}

describe('Stories', () => {
  it('shows the skeleton in the list container while the status is loading', async () => {
    const { fixture, element } = setup('loading');
    await fixture.whenStable();
    expect(element.querySelector('#stories-list app-story-table-skeleton')).not.toBeNull();
  });

  it('removes the skeleton when the status is loaded', async () => {
    const { fixture, store, element } = setup('loading');
    await fixture.whenStable();
    store.status.set('loaded');
    await fixture.whenStable();
    expect(element.querySelector('app-story-table-skeleton')).toBeNull();
  });

  it('shows the error state in the list container when the status is error', async () => {
    const { fixture, store, element } = setup('error');
    store.error.set({ kind: 'unavailable', retryAfterSeconds: null });
    await fixture.whenStable();
    expect(element.querySelector('#stories-list app-error-state .state')).not.toBeNull();
    expect(element.querySelector('app-story-table-skeleton')).toBeNull();
  });

  it('shows the empty state in the list container when the page has no stories', async () => {
    const { fixture, store, element } = setup('loaded');
    store.isEmpty.set(true);
    await fixture.whenStable();
    expect(element.querySelector('#stories-list app-empty-state .state')).not.toBeNull();
    expect(element.querySelector('app-error-state')).toBeNull();
  });
});

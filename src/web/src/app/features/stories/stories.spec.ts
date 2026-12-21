import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../../core/http/api-error';
import { translocoTesting } from '../../testing/transloco-testing';
import { StoriesStore } from './data/stories.store';
import { StoriesResponse, StoriesStatus, StoryItem } from './data/stories.models';
import { Stories } from './stories';

const story: StoryItem = {
  id: '1',
  rank: 1,
  title: 'First story',
  url: 'https://example.com/a',
  author: 'pg',
  time: new Date().toISOString(),
  points: 10,
  commentCount: 2,
  discussionUrl: 'https://news.ycombinator.com/item?id=1',
  text: null,
  isTrending: false,
};

const response: StoriesResponse = {
  items: [story],
  total: 45,
  page: 1,
  pageSize: 10,
  pageCount: 5,
  updatedAt: new Date().toISOString(),
  isStale: false,
};

function setup(status: StoriesStatus, result?: StoriesResponse) {
  const store = {
    status: signal<StoriesStatus>(status),
    result: signal<StoriesResponse | undefined>(result),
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

  it('shows the table with the caption when the page is loaded', async () => {
    const { fixture, element } = setup('loaded', response);
    await fixture.whenStable();
    expect(element.querySelector('#stories-list app-story-table')).not.toBeNull();
    expect(element.querySelector('caption')!.textContent!.trim()).toBe('Showing 1-1 of 45 stories');
    expect(element.querySelector('.summary')!.textContent!.trim()).toBe(
      'Showing 1-1 of 45 stories',
    );
  });

  it('shows no table while the page loads', async () => {
    const { fixture, element } = setup('loading');
    await fixture.whenStable();
    expect(element.querySelector('app-story-table')).toBeNull();
    expect(element.querySelector('.summary')!.textContent!.trim()).toBe('');
  });
});

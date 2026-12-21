import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../../core/http/api-error';
import { fakeStorage } from '../../testing/fake-storage';
import { provideRouter } from '@angular/router';
import { translocoTesting } from '../../testing/transloco-testing';
import { SavedStore } from './data/saved.store';
import { StoriesStore } from './data/stories.store';
import {
  DEFAULT_QUERY,
  StoriesQuery,
  StoriesResponse,
  StoriesStatus,
  StoryItem,
} from './data/stories.models';
import { Stories } from './stories';
import { Pager } from '../../shared/pager/pager';

const SLOW_AFTER_MS = 150;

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
  type: 'Story',
  poll: null,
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
    query: signal<StoriesQuery>(DEFAULT_QUERY),
    refreshing: signal(false),
    goToPage: vi.fn(),
    isEmpty: signal(false),
    error: signal<ApiError | undefined>(undefined),
    retry: vi.fn(),
    updatedAt: signal<string | undefined>(result?.updatedAt),
    isStale: signal(result?.isStale ?? false),
    paused: signal(false),
    setFeed: vi.fn(),
    searchText: signal(''),
    setSearch: vi.fn(),
  } satisfies Partial<StoriesStore>;
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [{ provide: StoriesStore, useValue: store }, provideRouter([])],
  });
  const fixture = TestBed.createComponent(Stories);
  return { fixture, store, element: fixture.nativeElement as HTMLElement };
}

const ALL_STORIES_CHIP = 0;
const SAVED_CHIP = 6;

describe('Stories', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows a notice with the age of the data when Hacker News did not answer', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:05:00Z'));
    const { fixture, element } = setup('loaded', {
      ...response,
      updatedAt: '2026-01-01T00:00:00Z',
      isStale: true,
    });
    await fixture.whenStable();
    const notice = element.querySelector('.stale');
    expect(notice?.getAttribute('role')).toBe('status');
    expect(notice?.textContent).toContain('5 min');
  });

  it('shows no notice when the data is fresh', async () => {
    const { fixture, element } = setup('loaded', response);
    await fixture.whenStable();
    expect(element.querySelector('.stale')).toBeNull();
  });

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

  it('shows the pager when the page has stories', async () => {
    const { fixture, element } = setup('loaded', response);
    await fixture.whenStable();
    expect(element.querySelector('.card app-pager')).not.toBeNull();
    expect(element.querySelector('app-pager .summary')!.textContent!.trim()).toBe(
      'Page 1 of 5, 45 total links',
    );
  });

  it('shows no pager while the first page loads', async () => {
    const { fixture, element } = setup('loading');
    await fixture.whenStable();
    expect(element.querySelector('app-pager')).toBeNull();
  });

  it('shows no pager in the error state', async () => {
    const { fixture, store, element } = setup('error');
    store.error.set({ kind: 'unavailable', retryAfterSeconds: null });
    await fixture.whenStable();
    expect(element.querySelector('app-pager')).toBeNull();
  });

  it('shows no pager when the page has no stories', async () => {
    const { fixture, store, element } = setup('loaded', { ...response, items: [], total: 0 });
    store.isEmpty.set(true);
    await fixture.whenStable();
    expect(element.querySelector('app-pager')).toBeNull();
  });

  it('shows the search text and sends a change to the store', async () => {
    const { fixture, store, element } = setup('loaded', response);
    store.searchText.set('rust');
    await fixture.whenStable();
    const input = element.querySelector<HTMLInputElement>('app-search-field input#search-input')!;
    expect(input.value).toBe('rust');
    input.value = 'go';
    input.dispatchEvent(new Event('input'));
    expect(store.setSearch).toHaveBeenCalledWith('go');
  });

  it('goes to the page on a page change', async () => {
    const { fixture, store } = setup('loaded', response);
    await fixture.whenStable();
    const pager = fixture.debugElement.query((node) => node.name === 'app-pager');
    (pager.componentInstance as Pager).pageChange.emit(3);
    expect(store.goToPage).toHaveBeenCalledWith(3);
  });

  it('puts the pager in a sticky bar as the last child of the card', async () => {
    const { fixture, element } = setup('loaded', response);
    await fixture.whenStable();
    const bar = element.querySelector('.pager-bar')!;
    expect(bar.querySelector('app-pager')).not.toBeNull();
    expect(bar.parentElement!.classList.contains('card')).toBe(true);
    expect(bar.parentElement!.lastElementChild).toBe(bar);
  });

  it('passes the refreshing state to the table as busy', async () => {
    const { fixture, store, element } = setup('loaded', response);
    await fixture.whenStable();
    expect(element.querySelector('table')!.hasAttribute('aria-busy')).toBe(false);
    store.refreshing.set(true);
    await fixture.whenStable();
    expect(element.querySelector('table')!.getAttribute('aria-busy')).toBe('true');
  });

  it('passes the refreshing state to the pager as busy', async () => {
    const { fixture, store, element } = setup('loaded', response);
    await fixture.whenStable();
    expect(element.querySelector('nav')!.getAttribute('aria-busy')).toBe('false');
    store.refreshing.set(true);
    await fixture.whenStable();
    expect(element.querySelector('nav')!.getAttribute('aria-busy')).toBe('true');
  });

  describe('slow refresh', () => {
    it('keeps the table, then shows the skeleton after 150 ms of refreshing', async () => {
      const { fixture, store, element } = setup('loaded', response);
      await fixture.whenStable();
      vi.useFakeTimers();
      store.refreshing.set(true);
      fixture.detectChanges();
      vi.advanceTimersByTime(SLOW_AFTER_MS - 1);
      fixture.detectChanges();
      expect(element.querySelector('app-story-table-skeleton')).toBeNull();
      expect(element.querySelector('app-story-table')).not.toBeNull();
      vi.advanceTimersByTime(1);
      fixture.detectChanges();
      expect(element.querySelector('app-story-table-skeleton')).not.toBeNull();
      expect(element.querySelector('app-story-table')).toBeNull();
    });

    it('shows the table again when the refresh ends', async () => {
      const { fixture, store, element } = setup('loaded', response);
      await fixture.whenStable();
      vi.useFakeTimers();
      store.refreshing.set(true);
      fixture.detectChanges();
      vi.advanceTimersByTime(SLOW_AFTER_MS);
      fixture.detectChanges();
      store.refreshing.set(false);
      fixture.detectChanges();
      expect(element.querySelector('app-story-table-skeleton')).toBeNull();
      expect(element.querySelector('app-story-table')).not.toBeNull();
    });

    it('never shows the skeleton when the refresh ends within 150 ms', async () => {
      const { fixture, store, element } = setup('loaded', response);
      await fixture.whenStable();
      vi.useFakeTimers();
      store.refreshing.set(true);
      fixture.detectChanges();
      vi.advanceTimersByTime(100);
      store.refreshing.set(false);
      fixture.detectChanges();
      vi.advanceTimersByTime(SLOW_AFTER_MS);
      fixture.detectChanges();
      expect(element.querySelector('app-story-table-skeleton')).toBeNull();
    });
  });

  describe('Saved chip', () => {
    const saved: StoryItem = { ...story, id: 's1', title: 'Saved one' };

    function chip(element: HTMLElement, index: number): HTMLButtonElement {
      return element.querySelectorAll<HTMLButtonElement>('app-feed-chips mat-button-toggle button')[
        index
      ];
    }

    it('pauses the store and shows the saved stories', async () => {
      const { fixture, store, element } = setup('loaded', response);
      TestBed.inject(SavedStore).toggle(saved);
      await fixture.whenStable();
      chip(element, SAVED_CHIP).click();
      await fixture.whenStable();
      expect(store.paused()).toBe(true);
      expect(element.querySelector('tbody .title')!.textContent).toContain('Saved one');
      expect(element.querySelector('caption')!.textContent!.trim()).toBe(
        'Showing 1-1 of 1 stories',
      );
    });

    it('keeps the pager idle while the feed refreshes', async () => {
      const { fixture, store, element } = setup('loaded', response);
      TestBed.inject(SavedStore).toggle(saved);
      await fixture.whenStable();
      chip(element, SAVED_CHIP).click();
      await fixture.whenStable();
      store.refreshing.set(true);
      await fixture.whenStable();
      expect(element.querySelector('nav')!.getAttribute('aria-busy')).toBe('false');
    });

    it('shows the feed again and resumes the store when a feed chip is clicked', async () => {
      const { fixture, store, element } = setup('loaded', response);
      TestBed.inject(SavedStore).toggle(saved);
      await fixture.whenStable();
      chip(element, SAVED_CHIP).click();
      await fixture.whenStable();
      chip(element, 1).click();
      await fixture.whenStable();
      expect(store.setFeed).toHaveBeenCalledWith('New');
      expect(store.paused()).toBe(false);
      expect(element.querySelector('tbody .title')!.textContent).toContain('First story');
    });

    function isOn(element: HTMLElement, index: number): boolean {
      return (
        chip(element, index)
          .closest('mat-button-toggle')
          ?.classList.contains('mat-button-toggle-checked') ?? false
      );
    }

    it('says that no saved story matches when the filters hide every saved story', async () => {
      const { fixture, store, element } = setup('loaded', response);
      TestBed.inject(SavedStore).toggle(saved);
      store.query.set({ ...DEFAULT_QUERY, trending: true });
      await fixture.whenStable();
      chip(element, SAVED_CHIP).click();
      await fixture.whenStable();
      expect(element.querySelector('app-empty-state .state-message')!.textContent).toContain(
        'No saved stories match these filters.',
      );
      expect(element.querySelector('app-pager')).toBeNull();
    });

    it('leaves the Saved list and sets the feed when a feed chip is clicked', async () => {
      const { fixture, store, element } = setup('loaded', response);
      TestBed.inject(SavedStore).toggle(saved);
      await fixture.whenStable();
      chip(element, SAVED_CHIP).click();
      await fixture.whenStable();
      chip(element, ALL_STORIES_CHIP + 1).click();
      await fixture.whenStable();
      expect(store.setFeed).toHaveBeenCalledWith('New');
      expect(isOn(element, SAVED_CHIP)).toBe(false);
      expect(store.paused()).toBe(false);
    });

    it('says that nothing is saved when the last saved story is removed', async () => {
      const { fixture, element } = setup('loaded', response);
      const savedStore = TestBed.inject(SavedStore);
      savedStore.toggle(saved);
      await fixture.whenStable();
      chip(element, SAVED_CHIP).click();
      savedStore.toggle(saved);
      await fixture.whenStable();
      expect(element.querySelector('app-empty-state .state-message')!.textContent).toContain(
        'Nothing saved yet',
      );
      expect(element.querySelector('app-pager')).toBeNull();
    });
  });
});

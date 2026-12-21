import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { translocoTesting } from '../../testing/transloco-testing';
import { StoriesResponse, StoryItem } from '../stories/data/stories.models';
import { StoriesStore } from '../stories/data/stories.store';
import { AuthorPage } from './author-page';
import { AuthorProfile } from './data/author.models';
import { AuthorsApiClient } from './data/authors-api-client';

const story: StoryItem = {
  id: '1',
  rank: 1,
  title: 'First story',
  url: 'https://example.com/a',
  author: 'ada',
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

const profile: AuthorProfile = {
  id: 'ada',
  created: '2020-01-01T00:00:00Z',
  karma: 1234,
  about: 'Maths. See https://example.com/ada now.',
  submittedCount: 99,
  updatedAt: new Date().toISOString(),
  isStale: false,
};

const unavailable = () => throwError(() => new HttpErrorResponse({ status: 503 }));
const notFound = () => throwError(() => new HttpErrorResponse({ status: 404 }));
const empty: StoriesResponse = { ...response, items: [], total: 0, pageCount: 0 };

interface Setup {
  profile?: Observable<AuthorProfile>;
  stories?: Observable<StoriesResponse>;
  url?: string;
  /** False when a request never ends, because the fixture then never becomes stable. */
  settle?: boolean;
}

async function setup(options: Setup = {}) {
  const api = {
    profile: vi.fn(() => options.profile ?? of(profile)),
    stories: vi.fn(() => options.stories ?? of(response)),
  };
  const stories = { paused: signal(false) };
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [
      provideRouter([{ path: 'authors/:id', component: AuthorPage }]),
      { provide: AuthorsApiClient, useValue: api },
      { provide: StoriesStore, useValue: stories },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(options.url ?? '/authors/ada', AuthorPage);
  if (options.settle === false) {
    harness.detectChanges();
  } else {
    await harness.fixture.whenStable();
  }
  const element = harness.routeNativeElement as HTMLElement;
  return { harness, api, stories, element };
}

function button(element: HTMLElement, text: string): HTMLButtonElement {
  return Array.from(element.querySelectorAll('button')).find(
    (candidate) => candidate.textContent?.trim() === text,
  ) as HTMLButtonElement;
}

describe('AuthorPage', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the id as the heading, the profile, and a link back to the stories', async () => {
    const { element } = await setup();
    expect(element.querySelector('h1')!.textContent).toBe('ada');
    expect(element.querySelector('.meta')!.textContent).toContain('Joined');
    const tiles = [...element.querySelectorAll('.tile')].map((tile) => tile.textContent!.trim());
    expect(tiles[0]).toContain('Karma');
    expect(tiles[0]).toContain('1,234');
    expect(tiles[1]).toContain('Posts');
    expect(tiles[1]).toContain('99');
    expect(tiles[2]).toContain('On HN for');
    const back = element.querySelector<HTMLAnchorElement>('a.back')!;
    expect(back.textContent).toBe('Back to stories');
    expect(back.getAttribute('href')).toBe('/');
  });

  it('shows no Show more button for a short about text', async () => {
    const { element } = await setup();
    expect(element.querySelector('.more')).toBeNull();
  });

  it('toggles a long about text with the Show more button', async () => {
    const { harness, element } = await setup({
      profile: of({ ...profile, about: 'x'.repeat(300) }),
    });
    const more = element.querySelector<HTMLButtonElement>('.more')!;
    expect(more.textContent).toContain('Show more');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('.about')!.classList.contains('clamped')).toBe(true);
    more.click();
    harness.detectChanges();
    expect(more.textContent).toContain('Show less');
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('.about')!.classList.contains('clamped')).toBe(false);
  });

  it('turns an address in the about text into a link and keeps the rest as text', async () => {
    const { element } = await setup();
    const link = element.querySelector<HTMLAnchorElement>('.about a')!;
    expect(link.getAttribute('href')).toBe('https://example.com/ada');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(element.querySelector('.about')!.textContent).toContain('Maths.');
  });

  it('shows no about text when the author wrote none', async () => {
    const { element } = await setup({ profile: of({ ...profile, about: undefined }) });
    expect(element.querySelector('.about')).toBeNull();
  });

  it('shows the stale note only when the profile is stale', async () => {
    const fresh = await setup();
    expect(fresh.element.querySelector('.stale')).toBeNull();
    TestBed.resetTestingModule();
    const stale = await setup({ profile: of({ ...profile, isStale: true }) });
    expect(stale.element.querySelector('.stale')!.getAttribute('role')).toBe('status');
  });

  it('shows the search field, the cap note, and the focus target of the skip link', async () => {
    const { element } = await setup();
    expect(element.querySelector('app-search-field input')!.id).toBe('search-input');
    expect(element.querySelector('.cap-note')!.textContent).toBe(
      'Stories from the newest posts of this author.',
    );
    expect(element.querySelector('#stories-list')!.getAttribute('tabindex')).toBe('-1');
  });

  it('searches the stories of the author with the typed text after the debounce', async () => {
    const { api, element } = await setup();
    vi.useFakeTimers();
    const input = element.querySelector<HTMLInputElement>('#search-input')!;
    input.value = 'rust';
    input.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(300);
    vi.useRealTimers();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/authors/ada?search=rust'));
    TestBed.tick();
    expect(api.stories).toHaveBeenLastCalledWith('ada', { page: 1, pageSize: 10, search: 'rust' });
    expect(api.profile).toHaveBeenCalledTimes(1);
  });

  it('shows the skeleton and no pager while the stories load', async () => {
    const { element } = await setup({ stories: NEVER, settle: false });
    expect(element.querySelector('#stories-list app-story-table-skeleton')).not.toBeNull();
    expect(element.querySelector('app-pager')).toBeNull();
  });

  it('shows the table, the caption, and the pager when the page has stories', async () => {
    const { element } = await setup();
    expect(element.querySelector('#stories-list app-story-table')).not.toBeNull();
    expect(element.querySelector('caption')!.textContent!.trim()).toBe('Showing 1-1 of 45 stories');
    expect(element.querySelector('app-pager')).not.toBeNull();
  });

  it('numbers the ranks from the first rank of the page', async () => {
    const { element } = await setup({ stories: of({ ...response, page: 2 }) });
    expect(element.querySelector('caption')!.textContent!.trim()).toBe(
      'Showing 11-11 of 45 stories',
    );
  });

  it('goes to the next page when the pager asks', async () => {
    const { harness, element } = await setup();
    button(element, 'Next').click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/authors/ada?page=2');
  });

  it('shows the empty text when the author has no stories', async () => {
    const { element } = await setup({ stories: of(empty) });
    expect(element.querySelector('#stories-list [role="status"]')!.textContent).toContain(
      'This author has no stories yet.',
    );
    expect(element.querySelector('app-pager')).toBeNull();
    expect(element.querySelector('app-story-table')).toBeNull();
  });

  it('names the search and clears it when no story matches', async () => {
    const { harness, element } = await setup({
      stories: of(empty),
      url: '/authors/ada?search=zzz',
    });
    const list = element.querySelector('#stories-list')!;
    expect(list.textContent).toContain('No stories match "zzz"');
    vi.useFakeTimers();
    button(element, 'Clear search').click();
    await vi.advanceTimersByTimeAsync(300);
    vi.useRealTimers();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/authors/ada'));
    void harness;
  });

  it('shows the not found text and the back link, and no list, for a 404', async () => {
    const { element } = await setup({ profile: notFound() });
    expect(element.textContent).toContain('No author with this name.');
    expect(element.querySelector('a.back')).not.toBeNull();
    expect(element.querySelector('h1')).toBeNull();
    expect(element.querySelector('#stories-list')).toBeNull();
  });

  it('shows a short message and a Retry button for another error, and Retry loads again', async () => {
    const { harness, api, element } = await setup({ profile: unavailable() });
    const list = element.querySelector('#stories-list')!;
    expect(list.textContent).toContain('Could not load this author.');
    button(element, 'Retry').click();
    await harness.fixture.whenStable();
    expect(api.profile).toHaveBeenCalledTimes(2);
  });

  it('moves the focus to the heading without scrolling once the profile has loaded', async () => {
    const { element } = await setup();
    expect(document.activeElement).toBe(element.querySelector('h1'));
    expect(element.querySelector('h1')!.getAttribute('tabindex')).toBe('-1');
  });

  it('keeps the focus where it is while the profile loads', async () => {
    const { element } = await setup({ profile: NEVER, settle: false });
    expect(document.activeElement).not.toBe(element.querySelector('h1'));
  });

  it('sets the document title from the id and restores the old title when it is destroyed', async () => {
    document.title = 'Before';
    const { harness } = await setup();
    expect(TestBed.inject(Title).getTitle()).toBe('ada · NewsFeed');
    harness.fixture.destroy();
    expect(TestBed.inject(Title).getTitle()).toBe('Before');
  });

  it('marks the card busy and says Loading author while the data loads', async () => {
    const { element } = await setup({ stories: NEVER, settle: false });
    expect(element.querySelector('.card')!.getAttribute('aria-busy')).toBe('true');
    const live = element.querySelector('p.visually-hidden[role="status"]')!;
    expect(live.textContent).toBe('Loading author');
  });

  it('shows a placeholder for the profile while it loads and none after', async () => {
    const waiting = await setup({ profile: NEVER, settle: false });
    expect(waiting.element.querySelector('.profile-wait')).not.toBeNull();
    expect(waiting.element.querySelector('p.meta')).toBeNull();
    TestBed.resetTestingModule();
    const loaded = await setup();
    expect(loaded.element.querySelector('.profile-wait')).toBeNull();
    expect(loaded.element.querySelector('p.meta')).not.toBeNull();
  });

  it('shows no placeholder when the profile failed', async () => {
    const { element } = await setup({ profile: unavailable() });
    expect(element.querySelector('.profile-wait')).toBeNull();
  });

  it('clears the busy mark and the loading text when the data has loaded', async () => {
    const { element } = await setup();
    expect(element.querySelector('.card')!.getAttribute('aria-busy')).toBe('false');
    expect(element.querySelector('p.visually-hidden[role="status"]')!.textContent).toBe('');
  });

  it('pauses the stories store when it is created and resumes it when it is destroyed', async () => {
    const { harness, stories } = await setup();
    expect(stories.paused()).toBe(true);
    harness.fixture.destroy();
    expect(stories.paused()).toBe(false);
  });
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SavedStore } from './saved.store';
import { SavedView } from './saved-view';
import { DEFAULT_QUERY, PAGE_SIZE, StoriesQuery, StoryItem } from './stories.models';
import { StoriesStore } from './stories.store';

function story(id: string, overrides: Partial<StoryItem> = {}): StoryItem {
  return {
    id,
    rank: 99,
    title: `Story ${id}`,
    url: `https://example.com/${id}`,
    author: 'pg',
    time: '2026-01-01T00:00:00Z',
    points: 1,
    commentCount: 0,
    discussionUrl: `https://news.ycombinator.com/item?id=${id}`,
    text: null,
    isTrending: false,
    type: 'Story',
    poll: null,
    ...overrides,
  };
}

function stories(count: number): StoryItem[] {
  return Array.from({ length: count }, (_, index) => story(String(index)));
}

function setup(saved: StoryItem[]) {
  const query = signal<StoriesQuery>({ ...DEFAULT_QUERY });
  const savedStories = signal<StoryItem[]>(saved);
  TestBed.configureTestingModule({
    providers: [
      { provide: StoriesStore, useValue: { query } },
      { provide: SavedStore, useValue: { stories: savedStories } },
    ],
  });
  return { query, savedStories, view: TestBed.inject(SavedView) };
}

describe('SavedView', () => {
  it('shows the first page and counts the pages', () => {
    const { view } = setup(stories(PAGE_SIZE + 2));
    expect(view.page()).toBe(1);
    expect(view.listing().items.length).toBe(PAGE_SIZE);
    expect(view.listing().total).toBe(PAGE_SIZE + 2);
    expect(view.listing().pageCount).toBe(2);
  });

  it('shows the page that the reader asks for', () => {
    const { view } = setup(stories(PAGE_SIZE + 2));
    view.goToPage(2);
    expect(view.page()).toBe(2);
    expect(view.listing().items.map((item) => item.rank)).toEqual([PAGE_SIZE + 1, PAGE_SIZE + 2]);
  });

  it('goes back to page 1 when the query changes', () => {
    const { view, query } = setup(stories(PAGE_SIZE + 2));
    view.goToPage(2);
    query.set({ ...query(), sort: 'points' });
    expect(view.page()).toBe(1);
  });

  it('shows the last page when the page that the reader asked for is gone', () => {
    const all = stories(PAGE_SIZE + 1);
    const { view, savedStories } = setup(all);
    view.goToPage(2);
    savedStories.set(all.slice(0, PAGE_SIZE));
    expect(view.page()).toBe(1);
    expect(view.listing().items.length).toBe(PAGE_SIZE);
  });

  it('narrows the saved stories with the query', () => {
    const found = story('target', { title: 'Zebrafish migration' });
    const { view, query } = setup([...stories(PAGE_SIZE + 2), found]);
    query.set({ ...query(), search: 'zebrafish' });
    expect(view.listing().total).toBe(1);
    expect(view.listing().items[0].rank).toBe(1);
    expect(view.listing().items[0].title).toBe('Zebrafish migration');
  });
});

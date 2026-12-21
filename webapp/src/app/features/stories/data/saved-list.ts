import { PAGE_SIZE, StoryItem } from './stories.models';

/** The orders that the user can pick for the saved stories. */
export type SortOrder = 'rank' | 'points' | 'comments' | 'newest';

/** What narrows and orders the saved stories: search text, order, Trending, the link filter and the type. */
export interface SavedFilter {
  search: string;
  sort: SortOrder;
  trending: boolean;
  hasLink: boolean;
  type: 'Poll' | null;
}

/** One page of saved stories to show. */
export interface StoryListing {
  items: StoryItem[];
  total: number;
  pageCount: number;
}

function comparatorFor(sort: SortOrder): ((a: StoryItem, b: StoryItem) => number) | undefined {
  if (sort === 'points') {
    return (a, b) => b.points - a.points;
  }
  if (sort === 'comments') {
    return (a, b) => b.commentCount - a.commentCount;
  }
  if (sort === 'newest') {
    return (a, b) => Date.parse(b.time) - Date.parse(a.time);
  }
  return undefined;
}

function matches(story: StoryItem, search: string): boolean {
  return (
    story.title.toLowerCase().includes(search) || (story.url ?? '').toLowerCase().includes(search)
  );
}

function passesTrending(story: StoryItem, trending: boolean): boolean {
  if (!trending) {
    return true;
  }
  return story.isTrending;
}

function passesLink(story: StoryItem, hasLink: boolean): boolean {
  if (!hasLink) {
    return true;
  }
  return (story.url ?? '') !== '';
}

function passesType(story: StoryItem, type: SavedFilter['type']): boolean {
  if (type === null) {
    return true;
  }
  return story.type === type;
}

/**
 * Filters the saved stories by the search text, Trending, the link filter and the type.
 * Then it sorts them and numbers them from 1 in that order.
 * Trending is the value at the time of saving.
 * The rank sort keeps the order of saving. Ties keep the order of saving.
 */
export function arrangeSaved(stories: StoryItem[], filter: SavedFilter): StoryItem[] {
  const text = filter.search.trim().toLowerCase();
  const found = stories.filter(
    (story) =>
      (text === '' || matches(story, text)) &&
      passesTrending(story, filter.trending) &&
      passesLink(story, filter.hasLink) &&
      passesType(story, filter.type),
  );
  const comparator = comparatorFor(filter.sort);
  if (comparator !== undefined) {
    found.sort(comparator);
  }
  return found.map((story, index) => ({ ...story, rank: index + 1 }));
}

/** The number of pages for a number of stories. It is at least 1. */
export function savedPageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

/** Cuts one page from the arranged saved stories. */
export function savedPage(arranged: StoryItem[], page: number): StoryListing {
  const start = (page - 1) * PAGE_SIZE;
  return {
    items: arranged.slice(start, start + PAGE_SIZE),
    total: arranged.length,
    pageCount: savedPageCount(arranged.length),
  };
}

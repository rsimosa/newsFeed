import { ParamMap } from '@angular/router';
import {
  DEFAULT_FEED,
  DEFAULT_QUERY,
  FEEDS,
  Feed,
  SORTS,
  SortOrder,
  StoriesQuery,
} from './stories.models';

/** The most characters of a search text. */
export const SEARCH_MAX_LENGTH = 100;

const POSITIVE_INTEGER = /^[1-9]\d*$/;

function pageFrom(value: string | null): number {
  if (value !== null && POSITIVE_INTEGER.test(value)) {
    return Number(value);
  }
  return DEFAULT_QUERY.page;
}

function feedFrom(value: string | null): Feed {
  const found = FEEDS.find((feed) => feed.toLowerCase() === value);
  return found ?? DEFAULT_FEED;
}

function sortFrom(value: string | null): SortOrder {
  const found = SORTS.find((sort) => sort === value);
  return found ?? DEFAULT_QUERY.sort;
}

/**
 * Reads a stories query from URL query parameters.
 * A missing or invalid value falls back to the default. The page size is always the default.
 */
export function queryFromParams(params: Pick<ParamMap, 'get'>): StoriesQuery {
  return {
    page: pageFrom(params.get('page')),
    pageSize: DEFAULT_QUERY.pageSize,
    search: (params.get('search') ?? DEFAULT_QUERY.search).slice(0, SEARCH_MAX_LENGTH),
    sort: sortFrom(params.get('sort')),
    hasLink: params.get('hasLink') === 'true',
    feed: feedFrom(params.get('feed')),
    trending: params.get('trending') === 'true',
  };
}

/** Returns the value as a string, or undefined when it equals the default. */
function unlessDefault<T>(value: T, defaultValue: T): string | undefined {
  if (value === defaultValue) {
    return undefined;
  }
  return String(value);
}

/**
 * Writes a stories query as URL query parameters.
 * A value that equals the default is undefined, so the default URL has no query string.
 * The feed is lowercase in the URL. The search text is in the URL only when it is not empty.
 * Trending and the link filter are in the URL only when they are on.
 */
export function queryToParams(query: StoriesQuery): Record<string, string | undefined> {
  return {
    page: unlessDefault(query.page, DEFAULT_QUERY.page),
    search: unlessDefault(query.search, DEFAULT_QUERY.search),
    sort: unlessDefault(query.sort, DEFAULT_QUERY.sort),
    hasLink: unlessDefault(query.hasLink, DEFAULT_QUERY.hasLink),
    feed: unlessDefault(query.feed, DEFAULT_FEED)?.toLowerCase(),
    trending: unlessDefault(query.trending, DEFAULT_QUERY.trending),
  };
}

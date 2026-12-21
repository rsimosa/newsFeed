import { ParamMap } from '@angular/router';
import { DEFAULT_QUERY, StoriesQuery } from './stories.models';

const POSITIVE_INTEGER = /^[1-9]\d*$/;

function pageFrom(value: string | null): number {
  if (value !== null && POSITIVE_INTEGER.test(value)) {
    return Number(value);
  }
  return DEFAULT_QUERY.page;
}

/**
 * Reads a stories query from URL query parameters.
 * A missing or invalid page falls back to page 1. The page size is always the default.
 */
export function queryFromParams(params: Pick<ParamMap, 'get'>): StoriesQuery {
  return {
    page: pageFrom(params.get('page')),
    pageSize: DEFAULT_QUERY.pageSize,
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
 */
export function queryToParams(query: StoriesQuery): Record<string, string | undefined> {
  return {
    page: unlessDefault(query.page, DEFAULT_QUERY.page),
  };
}

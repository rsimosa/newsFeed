import { ParamMap } from '@angular/router';
import { AuthorQuery } from './author.models';
import { DEFAULT_QUERY } from '../../stories/data/stories.models';
import { queryFromParams, queryToParams } from '../../stories/data/stories-query';

/**
 * Reads an author query from URL query parameters. It keeps the page and the search.
 * A missing or invalid value falls back to the default. The page size is always the default.
 */
export function authorQueryFromParams(params: Pick<ParamMap, 'get'>): AuthorQuery {
  const { page, pageSize, search } = queryFromParams(params);
  return { page, pageSize, search };
}

/**
 * Writes an author query as URL query parameters. A value that equals the default is undefined,
 * so the first page without a search has no query string.
 */
export function authorQueryToParams(query: AuthorQuery): Record<string, string | undefined> {
  const { page, search } = queryToParams({
    ...DEFAULT_QUERY,
    page: query.page,
    search: query.search,
  });
  return { page, search };
}

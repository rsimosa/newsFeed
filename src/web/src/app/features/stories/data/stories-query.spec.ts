import { convertToParamMap } from '@angular/router';
import { queryFromParams, queryToParams, SEARCH_MAX_LENGTH } from './stories-query';
import { DEFAULT_QUERY, StoriesQuery } from './stories.models';

describe('stories query', () => {
  it('reads the defaults from empty params', () => {
    expect(queryFromParams(convertToParamMap({}))).toEqual(DEFAULT_QUERY);
  });

  it('reads a valid page', () => {
    expect(queryFromParams(convertToParamMap({ page: '2' }))).toEqual({
      page: 2,
      pageSize: 10,
      search: '',
      sort: 'rank',
      hasLink: false,
      feed: 'Top',
      trending: false,
    });
  });

  it.each(['-3', 'abc', '0', '1.5', '', '1abc', '12x'])(
    'falls back to page 1 for page=%s',
    (page) => {
      expect(queryFromParams(convertToParamMap({ page })).page).toBe(1);
    },
  );

  it('ignores a pageSize in the URL', () => {
    expect(queryFromParams(convertToParamMap({ pageSize: '50' })).pageSize).toBe(10);
  });

  it.each([
    ['top', 'Top'],
    ['new', 'New'],
    ['best', 'Best'],
    ['job', 'Job'],
  ])('reads the feed %s', (feed, expected) => {
    expect(queryFromParams(convertToParamMap({ feed })).feed).toBe(expected);
  });

  it.each(['ask', 'JOB', '', 'jobs'])('falls back to the top feed for feed=%s', (feed) => {
    expect(queryFromParams(convertToParamMap({ feed })).feed).toBe('Top');
  });

  it('omits every default value', () => {
    expect(queryToParams(DEFAULT_QUERY)).toEqual({
      search: undefined,
      page: undefined,
      sort: undefined,
      hasLink: undefined,
      feed: undefined,
      trending: undefined,
    });
  });

  it('reads the search text', () => {
    expect(queryFromParams(convertToParamMap({ search: 'rust' })).search).toBe('rust');
  });

  it('cuts a search longer than the API limit', () => {
    const search = 'x'.repeat(SEARCH_MAX_LENGTH + 20);
    expect(queryFromParams(convertToParamMap({ search })).search).toBe(
      'x'.repeat(SEARCH_MAX_LENGTH),
    );
  });

  it('omits an empty search from the URL', () => {
    expect(queryToParams({ ...DEFAULT_QUERY, search: '' })['search']).toBeUndefined();
  });

  it('reads trending true only for the text true', () => {
    expect(queryFromParams(convertToParamMap({ trending: 'true' })).trending).toBe(true);
    expect(queryFromParams(convertToParamMap({ trending: '1' })).trending).toBe(false);
    expect(queryFromParams(convertToParamMap({ trending: 'yes' })).trending).toBe(false);
  });

  it.each(['points', 'comments', 'newest', 'rank'])('reads the sort %s', (sort) => {
    expect(queryFromParams(convertToParamMap({ sort })).sort).toBe(sort);
  });

  it.each(['oldest', 'foo', 'Points', ''])('falls back to rank for sort=%s', (sort) => {
    expect(queryFromParams(convertToParamMap({ sort })).sort).toBe('rank');
  });

  it('reads hasLink true only for the text true', () => {
    expect(queryFromParams(convertToParamMap({ hasLink: 'true' })).hasLink).toBe(true);
    expect(queryFromParams(convertToParamMap({ hasLink: 'yes' })).hasLink).toBe(false);
    expect(queryFromParams(convertToParamMap({ hasLink: '1' })).hasLink).toBe(false);
  });

  it('round trips a search, a page, a sort, the link filter, a feed, and Trending', () => {
    const query: StoriesQuery = {
      page: 3,
      pageSize: 10,
      search: 'go',
      sort: 'comments',
      hasLink: true,
      feed: 'Job',
      trending: true,
    };
    const params = queryToParams(query);
    expect(params).toEqual({
      search: 'go',
      page: '3',
      sort: 'comments',
      hasLink: 'true',
      feed: 'job',
      trending: 'true',
    });
    expect(queryFromParams(convertToParamMap(params as Record<string, string>))).toEqual(query);
  });
});

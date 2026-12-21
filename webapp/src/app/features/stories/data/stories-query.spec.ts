import { convertToParamMap } from '@angular/router';
import { queryFromParams, queryToParams, SEARCH_MAX_LENGTH } from './stories-query';
import { DEFAULT_QUERY, StoriesQuery } from './stories.models';

describe('stories query', () => {
  it('reads the defaults from empty params', () => {
    expect(queryFromParams(convertToParamMap({}))).toEqual(DEFAULT_QUERY);
  });

  it('reads valid values', () => {
    const params = convertToParamMap({
      search: 'rust',
      page: '2',
      sort: 'comments',
      hasLink: 'true',
      feed: 'job',
      trending: 'true',
    });
    expect(queryFromParams(params)).toEqual({
      page: 2,
      pageSize: 10,
      search: 'rust',
      sort: 'comments',
      hasLink: true,
      feed: 'Job',
      trending: true,
      type: null,
    });
  });

  it.each(['-3', 'abc', '0', '1.5', '', '1abc', '12x'])(
    'falls back to page 1 for page=%s',
    (page) => {
      expect(queryFromParams(convertToParamMap({ page })).page).toBe(1);
    },
  );

  it('falls back to rank for the removed oldest sort', () => {
    expect(queryFromParams(convertToParamMap({ sort: 'oldest' })).sort).toBe('rank');
  });

  it('cuts a search longer than the API limit', () => {
    const search = 'x'.repeat(SEARCH_MAX_LENGTH + 20);
    expect(queryFromParams(convertToParamMap({ search })).search).toBe(
      'x'.repeat(SEARCH_MAX_LENGTH),
    );
  });

  it('falls back to rank for an unknown sort', () => {
    expect(queryFromParams(convertToParamMap({ sort: 'foo' })).sort).toBe('rank');
  });

  it.each([
    ['top', 'Top'],
    ['new', 'New'],
    ['best', 'Best'],
    ['ask', 'Ask'],
    ['show', 'Show'],
    ['job', 'Job'],
  ])('reads the feed %s as %s', (feed, expected) => {
    expect(queryFromParams(convertToParamMap({ feed })).feed).toBe(expected);
  });

  it.each(['foo', 'Top', ''])('falls back to the Top feed for feed=%s', (feed) => {
    expect(queryFromParams(convertToParamMap({ feed })).feed).toBe('Top');
  });

  it('reads hasLink and trending true only for the text true', () => {
    const query = queryFromParams(convertToParamMap({ hasLink: 'yes', trending: '1' }));
    expect(query.hasLink).toBe(false);
    expect(query.trending).toBe(false);
  });

  it('ignores a pageSize in the URL', () => {
    expect(queryFromParams(convertToParamMap({ pageSize: '50' })).pageSize).toBe(10);
  });

  it('omits every default value', () => {
    expect(queryToParams(DEFAULT_QUERY)).toEqual({
      search: undefined,
      page: undefined,
      sort: undefined,
      hasLink: undefined,
      feed: undefined,
      trending: undefined,
      type: undefined,
    });
  });

  it('round trips a query with a lowercase feed in the URL', () => {
    const query: StoriesQuery = {
      page: 3,
      pageSize: 10,
      search: 'go',
      sort: 'comments',
      hasLink: true,
      feed: 'Job',
      trending: true,
      type: null,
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
    const map = convertToParamMap(params as Record<string, string>);
    expect(queryFromParams(map)).toEqual(query);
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
      type: null,
    });
  });

  it('reads type=poll and writes it in lowercase', () => {
    const query = queryFromParams(convertToParamMap({ type: 'poll', feed: 'ask' }));
    expect(query.type).toBe('Poll');
    expect(queryToParams(query)).toEqual(expect.objectContaining({ type: 'poll', feed: 'ask' }));
  });

  it.each(['story', 'Poll', 'foo', ''])('reads type=%s as every type', (type) => {
    expect(queryFromParams(convertToParamMap({ type })).type).toBeNull();
  });

  it('leaves the type out of the URL by default', () => {
    expect(queryToParams(DEFAULT_QUERY)['type']).toBeUndefined();
  });

  it('drops the type on the Job feed, when it reads and when it writes', () => {
    expect(queryFromParams(convertToParamMap({ feed: 'job', type: 'poll' })).type).toBeNull();
    const params = queryToParams({ ...DEFAULT_QUERY, feed: 'Job', type: 'Poll' });
    expect(params['type']).toBeUndefined();
  });

  it('reads the search text', () => {
    expect(queryFromParams(convertToParamMap({ search: 'rust' })).search).toBe('rust');
  });

  it('omits an empty search from the URL', () => {
    expect(queryToParams({ ...DEFAULT_QUERY, search: '' })['search']).toBeUndefined();
  });

  it('reads trending true only for the text true', () => {
    expect(queryFromParams(convertToParamMap({ trending: 'true' })).trending).toBe(true);
    expect(queryFromParams(convertToParamMap({ trending: '1' })).trending).toBe(false);
    expect(queryFromParams(convertToParamMap({ trending: 'yes' })).trending).toBe(false);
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
      type: null,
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

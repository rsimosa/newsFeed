import { convertToParamMap } from '@angular/router';
import { queryFromParams, queryToParams } from './stories-query';
import { DEFAULT_QUERY, StoriesQuery } from './stories.models';

describe('stories query', () => {
  it('reads the defaults from empty params', () => {
    expect(queryFromParams(convertToParamMap({}))).toEqual(DEFAULT_QUERY);
  });

  it('reads a valid page', () => {
    expect(queryFromParams(convertToParamMap({ page: '2' }))).toEqual({
      page: 2,
      pageSize: 10,
      feed: 'Top',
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

  it('omits the default page and the default feed', () => {
    expect(queryToParams(DEFAULT_QUERY)).toEqual({ page: undefined, feed: undefined });
  });

  it('round trips a page and a feed with the feed in lowercase', () => {
    const query: StoriesQuery = { page: 3, pageSize: 10, feed: 'Job' };
    const params = queryToParams(query);
    expect(params).toEqual({ page: '3', feed: 'job' });
    expect(queryFromParams(convertToParamMap(params as Record<string, string>))).toEqual(query);
  });
});

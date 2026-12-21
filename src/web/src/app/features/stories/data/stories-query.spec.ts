import { convertToParamMap } from '@angular/router';
import { queryFromParams, queryToParams } from './stories-query';
import { DEFAULT_QUERY } from './stories.models';

describe('stories query', () => {
  it('reads the defaults from empty params', () => {
    expect(queryFromParams(convertToParamMap({}))).toEqual(DEFAULT_QUERY);
  });

  it('reads a valid page', () => {
    expect(queryFromParams(convertToParamMap({ page: '2' }))).toEqual({ page: 2, pageSize: 10 });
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

  it('omits the default page', () => {
    expect(queryToParams(DEFAULT_QUERY)).toEqual({ page: undefined });
  });

  it('round trips a page', () => {
    const query = { page: 3, pageSize: 10 };
    const params = queryToParams(query);
    expect(params).toEqual({ page: '3' });
    expect(queryFromParams(convertToParamMap(params as Record<string, string>))).toEqual(query);
  });
});

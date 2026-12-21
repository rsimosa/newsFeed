import { convertToParamMap } from '@angular/router';
import { authorQueryFromParams, authorQueryToParams } from './author-query';

describe('author query', () => {
  it('reads the defaults from empty params', () => {
    expect(authorQueryFromParams(convertToParamMap({}))).toEqual({
      page: 1,
      pageSize: 10,
      search: '',
    });
  });

  it('reads the page and the search only', () => {
    const params = convertToParamMap({ page: '3', search: 'rust', sort: 'points', feed: 'job' });
    expect(authorQueryFromParams(params)).toEqual({ page: 3, pageSize: 10, search: 'rust' });
  });

  it.each(['0', 'abc', '-1'])('reads page %s as page 1', (page) => {
    expect(authorQueryFromParams(convertToParamMap({ page })).page).toBe(1);
  });

  it('writes no params for the default query', () => {
    expect(authorQueryToParams({ page: 1, pageSize: 10, search: '' })).toEqual({
      page: undefined,
      search: undefined,
    });
  });

  it('writes the page and the search when they are not the default', () => {
    expect(authorQueryToParams({ page: 2, pageSize: 10, search: 'rust' })).toEqual({
      page: '2',
      search: 'rust',
    });
  });

  it('writes the page and the search only', () => {
    expect(Object.keys(authorQueryToParams({ page: 2, pageSize: 10, search: 'x' }))).toEqual([
      'page',
      'search',
    ]);
  });
});

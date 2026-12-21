import { pageWindow } from './page-window';

const SLOTS = 7;

describe('pageWindow', () => {
  it.each([
    ['nothing without pages', 1, 0, []],
    ['one page for one page', 1, 1, [1]],
    ['every page for 7 pages', 4, 7, [1, 2, 3, 4, 5, 6, 7]],
    ['a run of 5 pages and a gap at page 1 of 8', 1, 8, [1, 2, 3, 4, 5, 'ellipsis', 8]],
    ['the start run up to page 4', 4, 25, [1, 2, 3, 4, 5, 'ellipsis', 25]],
    ['two gaps from page 5', 5, 25, [1, 'ellipsis', 4, 5, 6, 'ellipsis', 25]],
    ['two gaps up to page 21 of 25', 21, 25, [1, 'ellipsis', 20, 21, 22, 'ellipsis', 25]],
    ['the end run from page 22 of 25', 22, 25, [1, 'ellipsis', 21, 22, 23, 24, 25]],
    ['the end run at page 25 of 25', 25, 25, [1, 'ellipsis', 21, 22, 23, 24, 25]],
  ])('returns %s', (_name, page, pageCount, expected) => {
    expect(pageWindow(page, pageCount)).toEqual(expected);
  });

  it.each([8, 25, 50])('has 7 entries with the current page on every page of %i', (pageCount) => {
    for (let page = 1; page <= pageCount; page++) {
      const items = pageWindow(page, pageCount);
      expect(items).toHaveLength(SLOTS);
      expect(items).toContain(page);
    }
  });

  it('never repeats a page', () => {
    for (let page = 1; page <= 25; page++) {
      const numbers = pageWindow(page, 25).filter((i) => i !== 'ellipsis');
      expect(new Set(numbers).size).toBe(numbers.length);
    }
  });
});

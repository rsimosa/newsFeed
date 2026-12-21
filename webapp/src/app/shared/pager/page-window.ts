/** One entry of the numbered page list: a page number, or a gap between two page runs. */
export type PageWindowItem = number | 'ellipsis';

const NEIGHBOURS = 1;
const SLOTS = 2 * NEIGHBOURS + 5;
const EDGE_RUN = SLOTS - 2;

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

/**
 * Builds the numbered page list. Up to 7 pages show in full. More pages always give 7 entries,
 * so the list keeps its width from page to page: page 1, the last page, and a run of pages
 * that holds the current page and its neighbour on each side. A gap between two runs
 * becomes 'ellipsis'.
 * @param page the current page, from 1
 * @param pageCount the number of pages
 * @returns the entries in order, without duplicates; empty when pageCount is below 1
 */
export function pageWindow(page: number, pageCount: number): PageWindowItem[] {
  if (pageCount < 1) {
    return [];
  }
  if (pageCount <= SLOTS) {
    return range(1, pageCount);
  }
  if (page <= EDGE_RUN - NEIGHBOURS) {
    return [...range(1, EDGE_RUN), 'ellipsis', pageCount];
  }
  if (page > pageCount - (EDGE_RUN - NEIGHBOURS)) {
    return [1, 'ellipsis', ...range(pageCount - EDGE_RUN + 1, pageCount)];
  }
  return [1, 'ellipsis', ...range(page - NEIGHBOURS, page + NEIGHBOURS), 'ellipsis', pageCount];
}

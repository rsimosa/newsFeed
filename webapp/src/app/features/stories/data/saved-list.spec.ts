import { StoryItem } from './stories.models';
import { arrangeSaved, SavedFilter, savedPage, savedPageCount } from './saved-list';

function story(id: string, overrides: Partial<StoryItem> = {}): StoryItem {
  return {
    id,
    rank: 99,
    title: `Story ${id}`,
    url: `https://example.com/${id}`,
    author: 'pg',
    time: '2026-01-01T00:00:00Z',
    points: 1,
    commentCount: 0,
    discussionUrl: `https://news.ycombinator.com/item?id=${id}`,
    text: null,
    isTrending: false,
    type: 'Story',
    poll: null,
    ...overrides,
  };
}

function filter(overrides: Partial<SavedFilter> = {}): SavedFilter {
  return { search: '', sort: 'rank', trending: false, hasLink: false, type: null, ...overrides };
}

const ids = (stories: StoryItem[]): string[] => stories.map((item) => item.id);

describe('arrangeSaved', () => {
  const saved = [
    story('a', { points: 5, commentCount: 9, time: '2026-01-03T00:00:00Z' }),
    story('b', {
      url: null,
      points: 9,
      commentCount: 1,
      time: '2026-01-01T00:00:00Z',
    }),
    story('c', {
      isTrending: true,
      points: 7,
      commentCount: 5,
      time: '2026-01-02T00:00:00Z',
    }),
    story('d', {
      url: '',
      points: 2,
      commentCount: 3,
      time: '2026-01-04T00:00:00Z',
    }),
    story('e', {
      isTrending: true,
      points: 3,
      commentCount: 7,
      time: '2026-01-05T00:00:00Z',
    }),
  ];
  const withPoll = [...saved, story('p', { type: 'Poll', url: null })];

  it.each([
    ['keeps only the trending stories when trending is on', { trending: true }, ['c', 'e']],
    [
      'drops the stories with a null or empty url when the link filter is on',
      { hasLink: true },
      ['a', 'c', 'e'],
    ],
    ['combines the trending and link rules', { trending: true, hasLink: true }, ['c', 'e']],
    [
      'matches the search text in the title, ignoring case and spaces',
      { search: ' STORY C ' },
      ['c'],
    ],
    ['matches the search text in the url', { search: 'example.com/e' }, ['e']],
    ['does not match the search text in a missing url', { search: 'was here' }, []],
    ['keeps only the polls when the type is Poll', { type: 'Poll' }, ['p']],
  ] as const)('%s', (_name, overrides, expected) => {
    expect(ids(arrangeSaved(withPoll, filter(overrides)))).toEqual(expected);
  });

  it.each([
    ['rank', ['a', 'b', 'c', 'd', 'e']],
    ['points', ['b', 'c', 'a', 'e', 'd']],
    ['comments', ['a', 'e', 'c', 'd', 'b']],
    ['newest', ['e', 'd', 'a', 'c', 'b']],
  ] as const)('sorts by %s', (sort, expected) => {
    expect(ids(arrangeSaved(saved, filter({ sort })))).toEqual(expected);
  });

  it('numbers the ranks from 1 after the filter', () => {
    const arranged = arrangeSaved(saved, filter({ trending: true }));
    expect(arranged.map((item) => item.rank)).toEqual([1, 2]);
  });

  it('keeps the order of saving for equal sort values', () => {
    const ties = [story('x', { points: 4 }), story('y', { points: 4 })];
    expect(ids(arrangeSaved(ties, filter({ sort: 'points' })))).toEqual(['x', 'y']);
  });
});

describe('savedPageCount', () => {
  it.each([
    [0, 1],
    [1, 1],
    [10, 1],
    [11, 2],
    [25, 3],
  ])('gives %i stories %i pages', (total, pages) => {
    expect(savedPageCount(total)).toBe(pages);
  });
});

describe('savedPage', () => {
  const arranged = Array.from({ length: 12 }, (_, index) => story(String(index)));

  it.each([
    [1, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']],
    [2, ['10', '11']],
    [3, []],
  ])('cuts page %i from the arranged stories', (number, expected) => {
    const page = savedPage(arranged, number);
    expect(ids(page.items)).toEqual(expected);
    expect(page.total).toBe(12);
    expect(page.pageCount).toBe(2);
  });
});

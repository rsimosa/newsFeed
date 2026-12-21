import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../../testing/transloco-testing';
import { StoryItem } from '../data/stories.models';
import { StoryTable } from './story-table';

const withUrl: StoryItem = {
  id: '1',
  rank: 1,
  title: 'Show HN: A tiny tool',
  url: 'https://www.example.com/post',
  author: 'pg',
  time: new Date(Date.now() - 12 * 60_000).toISOString(),
  points: 42,
  commentCount: 7,
  discussionUrl: 'https://news.ycombinator.com/item?id=1',
  text: null,
  isTrending: false,
};
const withoutUrl: StoryItem = { ...withUrl, id: '2', rank: 2, url: null, author: 'sam' };

async function render(
  stories: StoryItem[],
  options: {
    firstRank?: number;
    caption?: string;
  } = {},
) {
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  const fixture = TestBed.createComponent(StoryTable);
  fixture.componentRef.setInput('stories', stories);
  fixture.componentRef.setInput('firstRank', options.firstRank ?? 1);
  fixture.componentRef.setInput('caption', options.caption ?? '');
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement as HTMLElement };
}

describe('StoryTable', () => {
  it('renders one row per story, numbered from the first rank', async () => {
    const { element } = await render([withUrl, withoutUrl], { firstRank: 21 });
    const ranks = [...element.querySelectorAll('tbody td.c-rank')].map((cell) => cell.textContent);
    expect(ranks).toEqual(['21', '22']);
  });

  it('pads a one-digit rank to two digits', async () => {
    const { element } = await render([withUrl]);
    expect(element.querySelector('tbody td.c-rank')!.textContent).toBe('01');
  });

  it('has no sort buttons in the header', async () => {
    const { element } = await render([withUrl]);
    expect(element.querySelector('thead button')).toBeNull();
    expect(element.querySelector('th[aria-sort]')).toBeNull();
  });

  it('links the title of a story with a url to that url in a new tab', async () => {
    const { element } = await render([withUrl]);
    const link = element.querySelector<HTMLAnchorElement>('a.title')!;
    expect(link.getAttribute('href')).toBe(withUrl.url);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(link.getAttribute('title')).toBe(withUrl.title);
    expect(link.querySelector('.visually-hidden')!.textContent).toBe('Opens in a new tab');
    expect(link.firstChild!.textContent).toBe(withUrl.title);
  });

  it('links a story without a url to its discussion, with the Hacker News domain', async () => {
    const { element } = await render([withoutUrl]);
    const link = element.querySelector<HTMLAnchorElement>('a.title')!;
    expect(link.getAttribute('href')).toBe(withoutUrl.discussionUrl);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(element.querySelector('.domain')!.textContent).toBe('news.ycombinator.com');
  });

  it('shows the domain without www, the author, and the age', async () => {
    const { element } = await render([withUrl]);
    expect(element.querySelector('.domain')!.textContent).toBe('example.com');
    expect(element.querySelector('.by-line')!.textContent).toContain('by @pg');
    expect(element.querySelector('td.c-posted')!.textContent).toBe('12 min. ago');
  });

  it('shows the points', async () => {
    const { element } = await render([withUrl]);
    expect(element.querySelector('td.c-points')!.textContent).toContain('42');
  });

  it.each([
    ['7 comments', 7],
    ['1 comment', 1],
  ])('links the comment count to the discussion with the label %s', async (label, commentCount) => {
    const { element } = await render([{ ...withUrl, commentCount }]);
    const link = element.querySelector<HTMLAnchorElement>('a.comments')!;
    expect(link.getAttribute('href')).toBe(withUrl.discussionUrl);
    expect(link.getAttribute('aria-label')).toBe(label);
    expect(link.textContent).toContain(String(commentCount));
  });

  it('measures the age again when the stories change', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-01-01T12:12:00Z'));
      const story = { ...withUrl, time: '2026-01-01T12:00:00Z' };
      const { fixture, element } = await render([story]);
      expect(element.querySelector('td.c-posted')!.textContent).toBe('12 min. ago');
      vi.setSystemTime(new Date('2026-01-01T14:12:00Z'));
      fixture.componentRef.setInput('stories', [{ ...story }]);
      await fixture.whenStable();
      expect(element.querySelector('td.c-posted')!.textContent).toBe('2 hr. ago');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the caption text that it is given', async () => {
    const { element } = await render([withUrl], { caption: 'Showing 1-1 of 1 stories' });
    expect(element.querySelector('caption')!.textContent!.trim()).toBe('Showing 1-1 of 1 stories');
  });
});

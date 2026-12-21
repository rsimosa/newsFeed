import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
  type: 'Story',
  poll: null,
};
const withoutUrl: StoryItem = { ...withUrl, id: '2', rank: 2, url: null, author: 'sam' };

async function openDetails(fixture: ComponentFixture<StoryTable>, element: HTMLElement) {
  element.querySelector<HTMLButtonElement>('button.expand')!.click();
  fixture.detectChanges();
  TestBed.inject(HttpTestingController)
    .match(() => true)
    .forEach((request) => request.flush({ items: [] }));
  await fixture.whenStable();
}

async function render(
  stories: StoryItem[],
  options: {
    firstRank?: number;
    caption?: string;
  } = {},
) {
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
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

  it('has no sort buttons in the header and no details row', async () => {
    const { element } = await render([withUrl]);
    expect(element.querySelector('thead button')).toBeNull();
    expect(element.querySelector('th[aria-sort]')).toBeNull();
    expect(element.querySelectorAll('tbody tr.row')).toHaveLength(1);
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

  it('marks a trending story as hot', async () => {
    const { element } = await render([{ ...withUrl, isTrending: true }, withoutUrl]);
    const rows = element.querySelectorAll('tbody tr.row');
    expect(rows[0].querySelector('.hot')!.getAttribute('aria-label')).toBe('Hot');
    expect(rows[1].querySelector('.hot')).toBeNull();
  });

  it('has no separate open-link icon button', async () => {
    const { element } = await render([withUrl]);
    expect(element.querySelector('td.c-actions ng-icon[name="phosphorArrowSquareOut"]')).toBeNull();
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

  describe('comments preview', () => {
    it('enables the arrow only for a story with comments', async () => {
      const { element } = await render([withUrl, { ...withoutUrl, commentCount: 0 }]);
      const rows = element.querySelectorAll('tbody tr.row');
      expect(rows[0].querySelector<HTMLButtonElement>('button.expand')!.disabled).toBe(false);
      expect(rows[1].querySelector<HTMLButtonElement>('button.expand')!.disabled).toBe(true);
    });

    it('opens and closes the details row on click', async () => {
      const { fixture, element } = await render([withUrl]);
      const button = element.querySelector<HTMLButtonElement>('button.expand')!;
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(button.getAttribute('aria-label')).toBe('Show comments');
      expect(element.querySelector('app-story-comments')).toBeNull();
      await openDetails(fixture, element);
      const details = element.querySelector('tr.details.open')!;
      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(button.getAttribute('aria-label')).toBe('Hide comments');
      expect(button.getAttribute('aria-controls')).toBe(details.id);
      expect(details.querySelector('td')!.getAttribute('colspan')).toBe('6');
      expect(details.querySelector('app-story-comments')).not.toBeNull();
      button.click();
      await fixture.whenStable();
      expect(button.getAttribute('aria-expanded')).toBe('false');
      expect(element.querySelector('.reveal')!.classList).toContain('closing');
      element
        .querySelector('.reveal')!
        .dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'opacity' }));
      await fixture.whenStable();
      expect(element.querySelector('tr.details.open')).toBeNull();
    });

    it('keeps the row for a transition of a child and removes it when the fade ends', async () => {
      const { fixture, element } = await render([withUrl]);
      const button = element.querySelector<HTMLButtonElement>('button.expand')!;
      await openDetails(fixture, element);
      button.click();
      await fixture.whenStable();
      const reveal = element.querySelector('.reveal')!;
      element
        .querySelector('app-story-comments')!
        .dispatchEvent(
          new TransitionEvent('transitionend', { propertyName: 'opacity', bubbles: true }),
        );
      reveal.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'transform' }));
      await fixture.whenStable();
      expect(element.querySelector('tr.details.open')).not.toBeNull();
      reveal.dispatchEvent(new TransitionEvent('transitionend', { propertyName: 'opacity' }));
      await fixture.whenStable();
      expect(element.querySelector('tr.details.open')).toBeNull();
    });

    it('removes the row after a timeout when no transition runs', async () => {
      const { fixture, element } = await render([withUrl]);
      const button = element.querySelector<HTMLButtonElement>('button.expand')!;
      await openDetails(fixture, element);
      vi.useFakeTimers();
      try {
        button.click();
        fixture.detectChanges();
        expect(element.querySelector('tr.details.open')).not.toBeNull();
        vi.advanceTimersByTime(500);
        fixture.detectChanges();
        expect(element.querySelector('tr.details.open')).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps the row when the reader opens it again while it closes', async () => {
      const { fixture, element } = await render([withUrl]);
      const button = element.querySelector<HTMLButtonElement>('button.expand')!;
      await openDetails(fixture, element);
      vi.useFakeTimers();
      try {
        button.click();
        fixture.detectChanges();
        button.click();
        fixture.detectChanges();
        vi.advanceTimersByTime(500);
        fixture.detectChanges();
        expect(element.querySelector('tr.details.open')).not.toBeNull();
        expect(element.querySelector('.reveal')!.classList).not.toContain('closing');
      } finally {
        vi.useRealTimers();
      }
    });

    it('closes the details when the stories change', async () => {
      const { fixture, element } = await render([withUrl]);
      await openDetails(fixture, element);
      expect(element.querySelector('tr.details.open')).not.toBeNull();
      fixture.componentRef.setInput('stories', [{ ...withUrl }]);
      await fixture.whenStable();
      expect(element.querySelector('tr.details.open')).toBeNull();
      expect(element.querySelector('button.expand')!.getAttribute('aria-expanded')).toBe('false');
    });

    it('shows the poll results above the comments in the open row of a poll', async () => {
      const poll = { optionCount: 1, options: [{ id: '9', text: 'Yes', votes: 3 }] };
      const { fixture, element } = await render([
        { ...withUrl, commentCount: 2, type: 'Poll', poll },
      ]);
      await openDetails(fixture, element);
      const details = element.querySelector('tr.details.open')!;
      const results = details.querySelector('app-poll-results')!;
      expect(results.textContent).toContain('3 votes, 100%');
      expect(results.nextElementSibling!.tagName).toBe('APP-STORY-COMMENTS');
      expect(element.querySelector('.tag')!.textContent).toBe('Poll');
    });

    it('closes the open row from the button Hide and puts the focus on the row button', async () => {
      const { fixture, element } = await render([withUrl]);
      await openDetails(fixture, element);
      const hide = element.querySelector<HTMLButtonElement>('tr.details.open button.hide')!;
      expect(hide.textContent).toContain('Hide');
      hide.click();
      fixture.detectChanges();
      expect(element.querySelector('button.expand')!.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(element.querySelector('button.expand'));
    });

    it('scrolls the details into view on a phone when a story opens below the fold', async () => {
      const scroll = vi.fn();
      const details = document.createElement('div');
      details.id = 'details-1';
      details.scrollIntoView = scroll;
      details.getBoundingClientRect = () => ({ top: 900 }) as DOMRect;
      document.body.append(details);
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width') }));
      try {
        const { fixture, element } = await render([withUrl]);
        await openDetails(fixture, element);
        expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
      } finally {
        vi.unstubAllGlobals();
        details.remove();
      }
    });

    it('does not scroll when the system asks for less motion', async () => {
      const scroll = vi.fn();
      const details = document.createElement('div');
      details.id = 'details-1';
      details.scrollIntoView = scroll;
      details.getBoundingClientRect = () => ({ top: 900 }) as DOMRect;
      document.body.append(details);
      vi.stubGlobal('matchMedia', () => ({ matches: true }));
      try {
        const { fixture, element } = await render([withUrl]);
        await openDetails(fixture, element);
        expect(scroll).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllGlobals();
        details.remove();
      }
    });

    it('does not scroll on a desktop width', async () => {
      const scroll = vi.fn();
      const details = document.createElement('div');
      details.id = 'details-1';
      details.scrollIntoView = scroll;
      details.getBoundingClientRect = () => ({ top: 900 }) as DOMRect;
      document.body.append(details);
      vi.stubGlobal('matchMedia', () => ({ matches: false }));
      try {
        const { fixture, element } = await render([withUrl]);
        await openDetails(fixture, element);
        expect(scroll).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllGlobals();
        details.remove();
      }
    });

    it('shows no comments block in the open row of a poll without comments', async () => {
      const poll = { optionCount: 1, options: [{ id: '9', text: 'Yes', votes: 3 }] };
      const { fixture, element } = await render([
        { ...withUrl, commentCount: 0, type: 'Poll', poll },
      ]);
      await openDetails(fixture, element);
      const details = element.querySelector('tr.details.open')!;
      expect(details.querySelector('app-poll-results')).not.toBeNull();
      expect(details.querySelector('app-story-comments')).toBeNull();
    });

    it('shows no poll results and no tag for a story', async () => {
      const { fixture, element } = await render([withUrl]);
      await openDetails(fixture, element);
      expect(element.querySelector('app-poll-results')).toBeNull();
      expect(element.querySelector('.tag')).toBeNull();
    });
  });
});

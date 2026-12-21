import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { translocoTesting } from '../../../testing/transloco-testing';
import { CommentsResponse } from '../data/stories.models';
import { StoryComments } from './story-comments';

const URL_PATH = '/api/v1/stories/1/comments';
const DISCUSSION = 'https://news.ycombinator.com/item?id=1';
const TWO: CommentsResponse = {
  items: [
    {
      id: '9',
      author: 'ann',
      time: new Date(Date.now() - 5 * 60_000).toISOString(),
      text: 'first',
    },
    {
      id: '10',
      author: 'bob',
      time: new Date(Date.now() - 2 * 3_600_000).toISOString(),
      text: 'second',
    },
  ],
};

const WITH_LINK: CommentsResponse = {
  items: [
    {
      id: '11',
      author: 'cy',
      time: new Date(Date.now() - 60_000).toISOString(),
      text: 'read https://e.co/a now',
    },
  ],
};

describe('StoryComments', () => {
  let http: HttpTestingController;

  async function render() {
    TestBed.configureTestingModule({
      imports: [translocoTesting],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(StoryComments);
    fixture.componentRef.setInput('storyId', '1');
    fixture.componentRef.setInput('discussionUrl', DISCUSSION);
    const element = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    return { fixture, element };
  }

  afterEach(() => http.verify());

  it('shows the heading with the shown and the total number of comments', async () => {
    const { fixture, element } = await render();
    fixture.componentRef.setInput('commentCount', 94);
    fixture.detectChanges();
    expect(element.querySelector('.heading')!.textContent).toBe('Top comments');
    http.expectOne(URL_PATH).flush(TWO);
    await fixture.whenStable();
    expect(element.querySelector('.heading')!.textContent).toBe('Top comments (2 of 94)');
  });

  it('shows only the number of comments when all of them show', async () => {
    const { fixture, element } = await render();
    fixture.componentRef.setInput('commentCount', 2);
    http.expectOne(URL_PATH).flush(TWO);
    await fixture.whenStable();
    expect(element.querySelector('.heading')!.textContent).toBe('Top comments (2)');
  });

  it('shows three skeleton lines and is busy while loading', async () => {
    const { element } = await render();
    expect(element.querySelectorAll('.bar')).toHaveLength(3);
    expect(element.querySelector('.comments')!.getAttribute('aria-busy')).toBe('true');
    http.expectOne(URL_PATH).flush(TWO);
  });

  it('disables the link to the full discussion while the comments load', async () => {
    const { element } = await render();
    const link = element.querySelector<HTMLAnchorElement>('a.all')!;
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(link.getAttribute('tabindex')).toBe('-1');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    http.expectOne(URL_PATH).flush(TWO);
  });

  it('makes the link to the full discussion active when the comments show', async () => {
    const { fixture, element } = await render();
    http.expectOne(URL_PATH).flush(TWO);
    await fixture.whenStable();
    const link = element.querySelector<HTMLAnchorElement>('a.all')!;
    expect(link.getAttribute('aria-disabled')).toBeNull();
    expect(link.getAttribute('tabindex')).not.toBe('-1');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.addEventListener('click', (e) => e.preventDefault(), { once: true });
    link.dispatchEvent(click);
  });

  it('shows each comment with the author, the age, and the text', async () => {
    const { fixture, element } = await render();
    http.expectOne(URL_PATH).flush(TWO);
    await fixture.whenStable();
    const bylines = [...element.querySelectorAll('.byline')].map((e) => e.textContent);
    const texts = [...element.querySelectorAll('.text')].map((e) => e.textContent?.trim());
    expect(bylines).toEqual(['@ann · 5 min. ago', '@bob · 2 hr. ago']);
    expect(texts).toEqual(['first', 'second']);
    expect(element.querySelector('.bar')).toBeNull();
    expect(element.querySelector('.comments')!.hasAttribute('aria-busy')).toBe(false);
  });

  it('links the author of a comment to the author page', async () => {
    const { fixture, element } = await render();
    http.expectOne(URL_PATH).flush(TWO);
    await fixture.whenStable();
    const links = [...element.querySelectorAll<HTMLAnchorElement>('.byline a.author')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/authors/ann', '/authors/bob']);
    expect(links[0]!.getAttribute('aria-label')).toBe('Stories by ann');
  });

  it('shows no author link when the author is empty', async () => {
    const { fixture, element } = await render();
    http.expectOne(URL_PATH).flush({ items: [{ ...TWO.items[0]!, author: '' }] });
    await fixture.whenStable();
    expect(element.querySelector('.byline a')).toBeNull();
  });

  it('measures the age again when new comments arrive', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const posted = '2026-01-01T12:00:00Z';
      const comment = { id: '9', author: 'ann', time: posted, text: 'first' };
      vi.setSystemTime(new Date('2026-01-01T12:05:00Z'));
      const { fixture, element } = await render();
      http.expectOne(URL_PATH).flush({ items: [comment] });
      await fixture.whenStable();
      expect(element.querySelector('.byline')!.textContent).toBe('@ann · 5 min. ago');
      vi.setSystemTime(new Date('2026-01-01T13:05:00Z'));
      fixture.componentRef.setInput('storyId', '2');
      fixture.detectChanges();
      http.expectOne('/api/v1/stories/2/comments').flush({ items: [comment] });
      await fixture.whenStable();
      expect(element.querySelector('.byline')!.textContent).toBe('@ann · 1 hr. ago');
    } finally {
      vi.useRealTimers();
    }
  });

  it('turns a web address in a comment into a safe link', async () => {
    const { fixture, element } = await render();
    http.expectOne(URL_PATH).flush(WITH_LINK);
    await fixture.whenStable();
    const link = element.querySelector('.text a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://e.co/a');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer nofollow ugc');
    expect(link.target).toBe('_blank');
    expect(element.querySelector('.text')!.textContent).toContain('read');
  });

  it('shows a short text when there are no comments', async () => {
    const { fixture, element } = await render();
    http.expectOne(URL_PATH).flush({ items: [] });
    await fixture.whenStable();
    expect(element.querySelector('.message')!.textContent).toContain('No comments to show yet.');
    expect(element.querySelector('.list')).toBeNull();
  });

  it('shows an error text without a status code, and Retry loads again', async () => {
    const { fixture, element } = await render();
    http.expectOne(URL_PATH).flush(null, { status: 503, statusText: 'x' });
    await fixture.whenStable();
    expect(element.querySelector('.message')!.textContent).toContain(
      'Could not load the comments.',
    );
    expect(element.textContent).not.toContain('503');
    element.querySelector<HTMLButtonElement>('.message button')!.click();
    fixture.detectChanges();
    http.expectOne(URL_PATH).flush(TWO);
    await fixture.whenStable();
    expect(element.querySelectorAll('.item')).toHaveLength(2);
    expect(element.querySelector('button.retry')).toBeNull();
  });

  it('links to the full discussion in a new tab when the load ends', async () => {
    const { fixture, element } = await render();
    http.expectOne(URL_PATH).flush(null, { status: 503, statusText: 'x' });
    await fixture.whenStable();
    const link = element.querySelector<HTMLAnchorElement>('a.all')!;
    expect(link.getAttribute('href')).toBe(DISCUSSION);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(link.textContent).toContain('Read full discussion');
  });
});

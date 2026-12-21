import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { translocoTesting } from '../../../testing/transloco-testing';
import { StoryTitle } from './story-title';

async function render(
  trending: boolean,
  overrides: Record<string, unknown> = {},
): Promise<HTMLElement> {
  TestBed.configureTestingModule({ imports: [translocoTesting], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(StoryTitle);
  const values = {
    title: 'A tiny tool',
    link: 'https://example.com/post',
    author: 'pg',
    rank: '01',
    domain: 'example.com',
    age: '12 min. ago',
    trending,
    ...overrides,
  };
  for (const [name, value] of Object.entries(values)) {
    fixture.componentRef.setInput(name, value);
  }
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('StoryTitle', () => {
  it('links the title to the story in a new tab', async () => {
    const link = (await render(false)).querySelector<HTMLAnchorElement>('a.title')!;
    expect(link.getAttribute('href')).toBe('https://example.com/post');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
  });

  it('shows the rank before the title and the domain as a link to the story', async () => {
    const element = await render(false);
    expect(element.querySelector('.rank-inline')!.textContent).toBe('01');
    const domain = element.querySelector<HTMLAnchorElement>('a.domain')!;
    expect(domain.textContent).toBe('example.com');
    expect(domain.getAttribute('href')).toBe('https://example.com/post');
    expect(domain.getAttribute('tabindex')).toBe('-1');
    expect(domain.getAttribute('aria-hidden')).toBe('true');
  });

  it('puts the external link icon inside the title link', async () => {
    const element = await render(false);
    expect(element.querySelector('a.title ng-icon.external')).not.toBeNull();
  });

  it('shows the author and the age', async () => {
    const element = await render(false);
    expect(element.querySelector('.by-line')!.textContent).toContain('by @pg');
    expect(element.querySelector('.age-line')!.textContent).toContain('12 min. ago');
  });

  it('links the author to the author page in both lines, with a name that says what it opens', async () => {
    const element = await render(false);
    const links = element.querySelectorAll<HTMLAnchorElement>('a.author');
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute('href')).toBe('/authors/pg');
      expect(link.textContent).toBe('@pg');
      expect(link.getAttribute('aria-label')).toBe('Stories by pg');
      expect(link.getAttribute('target')).toBeNull();
    }
  });

  it('shows the author as plain text when linkAuthor is false', async () => {
    const element = await render(false, { linkAuthor: false });
    expect(element.querySelector('a.author')).toBeNull();
    expect(element.querySelector('.by-line')!.textContent).toContain('by @pg');
  });

  it('shows no author link when the author is empty', async () => {
    const element = await render(false, { author: '' });
    expect(element.querySelector('a.author')).toBeNull();
  });

  it.each([
    [true, 'Poll'],
    [false, null],
  ])('with poll %s the tag shows %s', async (poll, text) => {
    const tag = (await render(false, { poll })).querySelector('.tag');
    expect(tag?.textContent ?? null).toBe(text);
  });

  it.each([
    ['shows the hot flame with a name for a trending story', true, 2, 'Hot'],
    ['shows no flame for a story that does not trend', false, 0, null],
  ])('%s', async (_name, trending, count, label) => {
    const flames = (await render(trending)).querySelectorAll('.hot');
    expect(flames).toHaveLength(count);
    expect(flames[0]?.getAttribute('aria-label') ?? null).toBe(label);
  });
});

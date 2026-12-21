import { TestBed } from '@angular/core/testing';
import { translocoTesting } from '../../../testing/transloco-testing';
import { StoryTitle } from './story-title';

async function render(): Promise<HTMLElement> {
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  const fixture = TestBed.createComponent(StoryTitle);
  const values = {
    title: 'A tiny tool',
    link: 'https://example.com/post',
    author: 'pg',
    rank: '01',
    domain: 'example.com',
    age: '12 min. ago',
  };
  for (const [name, value] of Object.entries(values)) {
    fixture.componentRef.setInput(name, value);
  }
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('StoryTitle', () => {
  it('links the title to the story in a new tab', async () => {
    const link = (await render()).querySelector<HTMLAnchorElement>('a.title')!;
    expect(link.getAttribute('href')).toBe('https://example.com/post');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
  });

  it('shows the domain as a link to the story', async () => {
    const element = await render();
    const domain = element.querySelector<HTMLAnchorElement>('a.domain')!;
    expect(domain.textContent).toBe('example.com');
    expect(domain.getAttribute('href')).toBe('https://example.com/post');
    expect(domain.getAttribute('tabindex')).toBe('-1');
    expect(domain.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows the rank before the title', async () => {
    const element = await render();
    expect(element.querySelector('.rank-inline')!.textContent).toBe('01');
  });

  it('shows the author and the age', async () => {
    const element = await render();
    expect(element.querySelector('.by-line')!.textContent).toContain('by @pg');
    expect(element.querySelector('.age-line')!.textContent).toContain('12 min. ago');
  });
});

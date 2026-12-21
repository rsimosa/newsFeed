import { TestBed } from '@angular/core/testing';
import { fakeStorage } from '../../../testing/fake-storage';
import { translocoTesting } from '../../../testing/transloco-testing';
import { Toast } from '../../../shared/toast/toast';
import { StoryItem } from '../data/stories.models';
import { StoryActions } from './story-actions';

const story: StoryItem = {
  id: '1',
  rank: 1,
  title: 'A tiny tool',
  url: null,
  author: 'pg',
  time: new Date().toISOString(),
  points: 1,
  commentCount: 3,
  discussionUrl: 'https://news.ycombinator.com/item?id=1',
  text: null,
  isTrending: false,
  type: 'Story',
  poll: null,
};

const show = vi.fn();

async function render(item: StoryItem, open = false) {
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [{ provide: Toast, useValue: { show } }],
  });
  const fixture = TestBed.createComponent(StoryActions);
  fixture.componentRef.setInput('story', item);
  fixture.componentRef.setInput('detailsId', 'details-1');
  fixture.componentRef.setInput('link', 'https://example.com/story');
  fixture.componentRef.setInput('open', open);
  await fixture.whenStable();
  return { fixture, element: fixture.nativeElement as HTMLElement };
}

describe('StoryActions', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    show.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('names the comments button after its state and links it to the details row', async () => {
    const { element } = await render(story, true);
    const button = element.querySelector('button.expand')!;
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe('details-1');
    expect(button.getAttribute('aria-label')).toBe('Hide comments');
  });

  it('tells the parent when the comments button is pressed', async () => {
    const { fixture, element } = await render(story);
    const toggled = vi.fn();
    fixture.componentInstance.toggled.subscribe(toggled);
    element.querySelector<HTMLButtonElement>('button.expand')!.click();
    expect(toggled).toHaveBeenCalledTimes(1);
  });

  it('puts the bookmark button before the comments button', async () => {
    const { element } = await render(story);
    const classes = [...element.querySelectorAll('button')].map((b) => b.className);
    expect(classes.findIndex((c) => c.includes('bookmark'))).toBeLessThan(
      classes.findIndex((c) => c.includes('expand')),
    );
  });

  it('saves and unsaves the story with the bookmark button', async () => {
    const { fixture, element } = await render(story);
    const bookmark = element.querySelector<HTMLButtonElement>('button.bookmark')!;
    expect(bookmark.getAttribute('aria-pressed')).toBe('false');
    expect(bookmark.getAttribute('aria-label')).toBe('Save link');
    bookmark.click();
    fixture.detectChanges();
    expect(bookmark.getAttribute('aria-pressed')).toBe('true');
    expect(bookmark.getAttribute('aria-label')).toBe('Remove bookmark');
    bookmark.click();
    fixture.detectChanges();
    expect(bookmark.getAttribute('aria-pressed')).toBe('false');
  });

  it('saves the story and shows a success toast with the bookmark button', async () => {
    const { element } = await render(story);
    element.querySelector<HTMLButtonElement>('button.bookmark')!.click();

    expect(show).toHaveBeenCalledWith('toast.saved', 'success');
  });

  it('removes the story and shows a plain toast with the bookmark button', async () => {
    const { element } = await render(story);
    const bookmark = element.querySelector<HTMLButtonElement>('button.bookmark')!;
    bookmark.click();
    bookmark.click();

    expect(show).toHaveBeenCalledWith('toast.removed');
  });

  it('names the arrow of a poll after the results and enables it with no comments', async () => {
    const poll = { options: [], optionCount: 0 };
    const { fixture, element } = await render({ ...story, commentCount: 0, type: 'Poll', poll });
    const button = element.querySelector<HTMLButtonElement>('button.expand')!;
    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-label')).toBe('Show poll results');
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    expect(button.getAttribute('aria-label')).toBe('Hide poll results');
  });

  it('shows the comment count in the label of the comments button, and Hide when open', async () => {
    const { fixture, element } = await render({ ...story, commentCount: 3 });
    const text = element.querySelector('button.expand .expand-text')!;
    expect(text.textContent).toBe('Comments (3)');
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();
    expect(text.textContent).toBe('Hide');
  });

  it('shows Poll results in the label for a poll with no comments', async () => {
    const poll = { options: [], optionCount: 0 };
    const { element } = await render({ ...story, commentCount: 0, type: 'Poll', poll });
    expect(element.querySelector('button.expand .expand-text')!.textContent).toBe('Poll results');
  });

  it('links the open-link button to the story in a new tab', async () => {
    const { element } = await render(story);
    const link = element.querySelector<HTMLAnchorElement>('a.open-link')!;
    expect(link.getAttribute('href')).toBe('https://example.com/story');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('keeps the comments names for a story whose poll field is missing', async () => {
    const old = { ...story, poll: undefined } as unknown as StoryItem;
    const { element } = await render(old);
    expect(element.querySelector('button.expand')!.getAttribute('aria-label')).toBe(
      'Show comments',
    );
  });

  it.each([
    [0, true],
    [3, false],
  ])('with %s comments the comments button is disabled: %s', async (commentCount, disabled) => {
    const { element } = await render({ ...story, commentCount });
    expect(element.querySelector<HTMLButtonElement>('button.expand')!.disabled).toBe(disabled);
  });
});

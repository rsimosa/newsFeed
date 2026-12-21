import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import en from '../../../core/i18n/en.json';
import { translocoTesting } from '../../../testing/transloco-testing';
import { DEFAULT_QUERY, StoriesQuery } from '../data/stories.models';
import { StoriesStore } from '../data/stories.store';
import { FeedChips } from './feed-chips';

const ALL_STORIES_CHIP = 0;
const JOBS_CHIP = 3;

function setup(query: Partial<StoriesQuery> = {}) {
  const store = {
    query: signal<StoriesQuery>({ ...DEFAULT_QUERY, ...query }),
    setFeed: vi.fn(),
  };
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [{ provide: StoriesStore, useValue: store }],
  });
  const fixture = TestBed.createComponent(FeedChips);
  const element = fixture.nativeElement as HTMLElement;
  const chip = (index: number): HTMLButtonElement =>
    element.querySelectorAll<HTMLButtonElement>('mat-button-toggle button')[index];
  const isOn = (index: number): boolean =>
    chip(index).closest('mat-button-toggle')?.classList.contains('mat-button-toggle-checked') ??
    false;
  return { fixture, store, chip, isOn };
}

describe('FeedChips', () => {
  it('shows four chips and turns on the chip of the feed in the query', async () => {
    const { fixture, isOn } = setup({ feed: 'Job' });
    await fixture.whenStable();
    expect(
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.segmented-label')).map(
        (node) => node.textContent,
      ),
    ).toEqual([en.chips.all, en.chips.new, en.chips.best, en.chips.jobs]);
    expect(isOn(JOBS_CHIP)).toBe(true);
    expect(isOn(ALL_STORIES_CHIP)).toBe(false);
  });

  it('does not change the query when it shows the chips', async () => {
    const { fixture, store } = setup({ feed: 'Job' });
    await fixture.whenStable();
    expect(store.setFeed).not.toHaveBeenCalled();
  });

  it('sets the feed of the chip that the reader picks', async () => {
    const { fixture, store, chip } = setup();
    await fixture.whenStable();
    chip(JOBS_CHIP).click();
    expect(store.setFeed).toHaveBeenCalledWith('Job');
  });

  it('gives a short text only to the first chip', async () => {
    const { fixture } = setup();
    await fixture.whenStable();
    const feeds = (fixture.nativeElement as HTMLElement).querySelector('app-segmented.feeds');
    if (feeds === null) {
      throw new Error('The feeds control is missing');
    }
    const texts = (selector: string) =>
      Array.from(feeds.querySelectorAll(selector)).map((node) => node.textContent);
    const labels = texts('.segmented-label');
    const shorts = texts('.segmented-short');
    expect(shorts[0]).toBe(en.chips.allShort);
    expect(shorts[0]).not.toBe(labels[0]);
    expect(shorts.length).toBe(labels.length);
    for (let index = 1; index < labels.length; index++) {
      expect(shorts[index]).toBe(labels[index]);
    }
  });
});

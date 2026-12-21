import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import en from '../../../core/i18n/en.json';
import { translocoTesting } from '../../../testing/transloco-testing';
import { DEFAULT_QUERY, StoriesQuery } from '../data/stories.models';
import { fakeStorage } from '../../../testing/fake-storage';
import { SavedStore } from '../data/saved.store';
import { StoriesStore } from '../data/stories.store';
import { FeedChips } from './feed-chips';

const ALL_STORIES_CHIP = 0;
const JOBS_CHIP = 3;
const SAVED_CHIP = 4;
const TRENDING_CHIP = 5;

function setup(query: Partial<StoriesQuery> = {}, savedCount = 1) {
  const store = {
    query: signal<StoriesQuery>({ ...DEFAULT_QUERY, ...query }),
    setFeed: vi.fn(),
    setTrending: vi.fn(),
  };
  TestBed.configureTestingModule({
    imports: [translocoTesting],
    providers: [
      { provide: StoriesStore, useValue: store },
      { provide: SavedStore, useValue: { count: signal(savedCount) } },
    ],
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
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows four feed chips and Saved, and turns on the chip of the feed in the query', async () => {
    const { fixture, isOn } = setup({ feed: 'Job' });
    await fixture.whenStable();
    expect(
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('.feeds .segmented-label'),
      ).map((node) => node.textContent),
    ).toEqual([en.chips.all, en.chips.new, en.chips.best, en.chips.jobs, en.chips.saved]);
    expect(isOn(JOBS_CHIP)).toBe(true);
    expect(isOn(ALL_STORIES_CHIP)).toBe(false);
  });

  it('does not change the query when it shows the chips', async () => {
    const { fixture, store } = setup({ feed: 'Job', trending: true });
    await fixture.whenStable();
    expect(store.setFeed).not.toHaveBeenCalled();
    expect(store.setTrending).not.toHaveBeenCalled();
  });

  it('sets the feed of the chip that the reader picks', async () => {
    const { fixture, store, chip } = setup();
    await fixture.whenStable();
    chip(JOBS_CHIP).click();
    expect(store.setFeed).toHaveBeenCalledWith('Job');
  });

  it('shows Trending as a button that is pressed when the query has it on', async () => {
    const { fixture, chip, isOn } = setup({ trending: true });
    await fixture.whenStable();
    expect(chip(TRENDING_CHIP).textContent).toContain(en.chips.trending);
    expect(chip(TRENDING_CHIP).getAttribute('aria-pressed')).toBe('true');
    expect(isOn(TRENDING_CHIP)).toBe(true);
    expect(isOn(ALL_STORIES_CHIP)).toBe(true);
  });

  it('turns Trending on and off with a click', async () => {
    const { fixture, store, chip } = setup();
    await fixture.whenStable();
    expect(chip(TRENDING_CHIP).getAttribute('aria-pressed')).toBe('false');
    chip(TRENDING_CHIP).click();
    expect(store.setTrending).toHaveBeenCalledWith(true);
    store.query.update((query) => ({ ...query, trending: true }));
    await fixture.whenStable();
    chip(TRENDING_CHIP).click();
    expect(store.setTrending).toHaveBeenLastCalledWith(false);
  });

  it('shows the count of saved stories on the Saved chip', async () => {
    const { fixture, chip } = setup({}, 3);
    await fixture.whenStable();
    expect(chip(SAVED_CHIP).querySelector('.segmented-count')!.textContent).toBe('3');
  });

  it('turns the Saved chip off while nothing is saved', async () => {
    const { fixture, chip } = setup({}, 0);
    await fixture.whenStable();
    expect(chip(SAVED_CHIP).disabled).toBe(true);
  });

  it('turns on Saved and turns off the feed chip when the reader picks Saved', async () => {
    const { fixture, store, chip, isOn } = setup();
    await fixture.whenStable();
    chip(SAVED_CHIP).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.showSaved()).toBe(true);
    expect(isOn(SAVED_CHIP)).toBe(true);
    expect(isOn(ALL_STORIES_CHIP)).toBe(false);
    expect(store.setFeed).not.toHaveBeenCalled();
  });

  it('leaves Saved and sets the feed when the reader picks a feed chip', async () => {
    const { fixture, store, chip, isOn } = setup();
    fixture.componentRef.setInput('showSaved', true);
    await fixture.whenStable();
    chip(JOBS_CHIP).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.showSaved()).toBe(false);
    expect(isOn(SAVED_CHIP)).toBe(false);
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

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
const ASK_CHIP = 3;
const SHOW_CHIP = 4;
const JOBS_CHIP = 5;
const SAVED_CHIP = 6;
const TRENDING_CHIP = 7;
const POLLS_CHIP = 8;

function setup(query: Partial<StoriesQuery> = {}, savedCount = 1) {
  const store = {
    query: signal<StoriesQuery>({ ...DEFAULT_QUERY, ...query }),
    setFeed: vi.fn(),
    setTrending: vi.fn(),
    setType: vi.fn(),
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
  const selectOptions = async (): Promise<HTMLElement[]> => {
    element.querySelector<HTMLElement>('app-select .mat-mdc-select-trigger')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return Array.from(document.querySelectorAll<HTMLElement>('mat-option'));
  };
  return { fixture, store, chip, isOn, selectOptions };
}

describe('FeedChips', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
  });

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((node) => node.replaceChildren());
    vi.unstubAllGlobals();
  });

  it('shows six feed chips and Saved, and turns on the chip of the feed in the query', async () => {
    const { fixture, isOn } = setup({ feed: 'Job' });
    await fixture.whenStable();
    expect(
      Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('.feeds .segmented-label'),
      ).map((node) => node.textContent),
    ).toEqual([
      en.chips.all,
      en.chips.new,
      en.chips.best,
      en.chips.ask,
      en.chips.show,
      en.chips.jobs,
      en.chips.saved,
    ]);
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

  it.each([
    [ASK_CHIP, 'Ask'],
    [SHOW_CHIP, 'Show'],
  ])('sets the feed of the chip %i, %s', async (index, feed) => {
    const { fixture, store, chip } = setup();
    await fixture.whenStable();
    chip(index).click();
    expect(store.setFeed).toHaveBeenCalledWith(feed);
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

  it('shows Polls as a button that is pressed when the query holds the Poll type', async () => {
    const { fixture, chip } = setup({ type: 'Poll' });
    await fixture.whenStable();
    expect(chip(POLLS_CHIP).textContent).toContain(en.chips.polls);
    expect(chip(POLLS_CHIP).getAttribute('aria-pressed')).toBe('true');
    expect(chip(POLLS_CHIP).disabled).toBe(false);
  });

  it('turns Polls on and off with a click', async () => {
    const { fixture, store, chip } = setup();
    await fixture.whenStable();
    expect(chip(POLLS_CHIP).getAttribute('aria-pressed')).toBe('false');
    chip(POLLS_CHIP).click();
    expect(store.setType).toHaveBeenCalledWith('Poll');
    expect(store.setTrending).not.toHaveBeenCalled();
    store.query.update((query) => ({ ...query, type: 'Poll' }));
    await fixture.whenStable();
    chip(POLLS_CHIP).click();
    expect(store.setType).toHaveBeenLastCalledWith(null);
  });

  it('turns Polls off on the Job feed and says why in the title', async () => {
    const { fixture, chip } = setup({ feed: 'Job' });
    await fixture.whenStable();
    expect(chip(POLLS_CHIP).disabled).toBe(true);
    const toggle = chip(POLLS_CHIP).closest('mat-button-toggle')!;
    expect(toggle.getAttribute('title')).toBe(en.chips.pollsOffOnJobs);
  });

  it('gives Polls no title on a feed that has polls', async () => {
    const { fixture, chip } = setup();
    await fixture.whenStable();
    expect(chip(POLLS_CHIP).closest('mat-button-toggle')!.hasAttribute('title')).toBe(false);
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

  it('gives a short text only to the first, Ask and Show chips', async () => {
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
    expect(shorts[ASK_CHIP]).toBe(en.chips.askShort);
    expect(shorts[SHOW_CHIP]).toBe(en.chips.showShort);
    for (let index = 1; index < labels.length; index++) {
      if (index !== ASK_CHIP && index !== SHOW_CHIP) {
        expect(shorts[index]).toBe(labels[index]);
      }
    }
  });

  it('shows the feeds and Saved with its count in the select, and the current feed as the value', async () => {
    const { fixture, selectOptions } = setup({ feed: 'Ask' }, 3);
    await fixture.whenStable();
    const select = (fixture.nativeElement as HTMLElement).querySelector('app-select mat-select')!;
    expect(select.getAttribute('aria-label')).toBe(en.chips.label);
    expect(select.querySelector('.mat-mdc-select-value-text')!.textContent!.trim()).toBe(
      en.chips.ask,
    );
    const options = await selectOptions();
    expect(options.map((option) => option.textContent!.trim())).toEqual([
      en.chips.all,
      en.chips.new,
      en.chips.best,
      en.chips.ask,
      en.chips.show,
      en.chips.jobs,
      `${en.chips.saved} (3)`,
    ]);
  });

  it('sets the feed that the reader picks in the select', async () => {
    const { fixture, store, selectOptions } = setup();
    await fixture.whenStable();
    const options = await selectOptions();
    options[SHOW_CHIP].click();
    expect(store.setFeed).toHaveBeenCalledWith('Show');
    expect(fixture.componentInstance.showSaved()).toBe(false);
  });

  it('turns on Saved when the reader picks Saved in the select, and does not set a feed', async () => {
    const { fixture, store, selectOptions } = setup();
    await fixture.whenStable();
    const options = await selectOptions();
    options[SAVED_CHIP].click();
    expect(fixture.componentInstance.showSaved()).toBe(true);
    expect(store.setFeed).not.toHaveBeenCalled();
  });

  it('turns off the Saved option of the select while nothing is saved', async () => {
    const { fixture, selectOptions } = setup({}, 0);
    await fixture.whenStable();
    const options = await selectOptions();
    expect(options[SAVED_CHIP].getAttribute('aria-disabled')).toBe('true');
  });

  it('shows Saved as the value of the select while the Saved view is on', async () => {
    const { fixture } = setup();
    fixture.componentRef.setInput('showSaved', true);
    await fixture.whenStable();
    const value = (fixture.nativeElement as HTMLElement).querySelector(
      'app-select .mat-mdc-select-value-text',
    )!;
    expect(value.textContent).toContain(en.chips.saved);
  });
});

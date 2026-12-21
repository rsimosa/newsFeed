import { TestBed } from '@angular/core/testing';
import { StoryItem } from './stories.models';
import { fakeStorage } from '../../../testing/fake-storage';
import { translocoTesting } from '../../../testing/transloco-testing';
import { SAVED_KEY, SavedStore } from './saved.store';

function story(id: string): StoryItem {
  return {
    id,
    rank: 1,
    title: 'Story ' + id,
    url: null,
    author: 'a',
    time: '2026-01-01T00:00:00Z',
    points: 1,
    commentCount: 0,
    discussionUrl: 'd',
    text: null,
    isTrending: false,
    type: 'Story',
    poll: null,
  };
}

function create(initial: Record<string, string> = {}): SavedStore {
  vi.stubGlobal('localStorage', fakeStorage(initial));
  TestBed.configureTestingModule({ imports: [translocoTesting] });
  return TestBed.inject(SavedStore);
}

describe('SavedStore', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts empty', () => {
    const store = create();
    expect(store.stories()).toEqual([]);
    expect(store.count()).toBe(0);
  });

  it('saves a story first in the list and writes it to localStorage', () => {
    const store = create();
    store.toggle(story('1'));
    store.toggle(story('2'));
    expect(store.stories().map((item) => item.id)).toEqual(['2', '1']);
    expect(store.count()).toBe(2);
    expect(store.isSaved('1')).toBe(true);
    const written = JSON.parse(localStorage.getItem('newsfeed.saved')!) as StoryItem[];
    expect(written.map((item) => item.id)).toEqual(['2', '1']);
  });

  it('removes a story that is already saved when it toggles', () => {
    const store = create();
    store.toggle(story('1'));
    store.toggle(story('1'));
    expect(store.isSaved('1')).toBe(false);
    expect(store.count()).toBe(0);
    expect(localStorage.getItem(SAVED_KEY)).toBe('[]');
  });

  it.each([
    ['saves a story that is not saved and returns true', 0, true],
    ['removes a story that is saved and returns false', 1, false],
  ])('%s', (_name, alreadySaved, expected) => {
    const store = create();
    for (let count = 0; count < alreadySaved; count++) {
      store.toggle(story('1'));
    }
    expect(store.toggle(story('1'))).toBe(expected);
    expect(store.isSaved('1')).toBe(expected);
  });

  it('removes by id and ignores an unknown id', () => {
    const store = create();
    store.toggle(story('1'));
    store.remove('9');
    expect(store.count()).toBe(1);
    store.remove('1');
    expect(store.count()).toBe(0);
  });

  it('reads the saved stories from localStorage', () => {
    const store = create({ [SAVED_KEY]: JSON.stringify([story('7')]) });
    expect(store.isSaved('7')).toBe(true);
  });

  it('keeps only items with a string id and title', () => {
    const raw = JSON.stringify([story('7'), { id: 5, title: 'x' }, null, 'text']);
    expect(
      create({ [SAVED_KEY]: raw })
        .stories()
        .map((item) => item.id),
    ).toEqual(['7']);
  });

  it.each(['id', 'rank', 'url', 'isTrending', 'commentCount'])(
    'drops a stored item that has no %s',
    (field) => {
      const partial: Partial<StoryItem> = story('8');
      delete partial[field as keyof StoryItem];
      const raw = JSON.stringify([partial, story('7')]);
      expect(
        create({ [SAVED_KEY]: raw })
          .stories()
          .map((item) => item.id),
      ).toEqual(['7']);
    },
  );

  it('keeps an item with a url and a text', () => {
    const full = { ...story('7'), url: 'https://e.co', text: 'hi' };
    const raw = JSON.stringify([full]);
    expect(create({ [SAVED_KEY]: raw }).stories()).toEqual([full]);
  });

  it.each(['url', 'text'])('drops a stored item whose %s is a number', (field) => {
    const raw = JSON.stringify([{ ...story('8'), [field]: 5 }, story('7')]);
    expect(create({ [SAVED_KEY]: raw }).count()).toBe(1);
  });

  it('keeps an old entry without type and poll and gives it the defaults', () => {
    const old: Partial<StoryItem> = story('7');
    delete old.type;
    delete old.poll;
    const stored = create({ [SAVED_KEY]: JSON.stringify([old]) }).stories();
    expect(stored).toEqual([story('7')]);
  });

  it('keeps an entry with a valid poll', () => {
    const poll = { optionCount: 2, options: [{ id: '1', text: 'Yes', votes: 6 }] };
    const full: StoryItem = { ...story('7'), type: 'Poll', poll };
    expect(create({ [SAVED_KEY]: JSON.stringify([full]) }).stories()).toEqual([full]);
  });

  it.each([
    ['a type that is not a story type', { type: 'Other' }],
    ['a type that is null', { type: null }],
    ['a poll that is a number', { poll: 5 }],
    ['a poll without options', { poll: { optionCount: 1 } }],
    ['a poll without optionCount', { poll: { options: [] } }],
    [
      'an option with a string for votes',
      {
        poll: { optionCount: 1, options: [{ id: '1', text: 'Yes', votes: '6' }] },
      },
    ],
    ['an option that is not an object', { poll: { optionCount: 1, options: [null] } }],
  ])('drops an entry with %s', (_name, change) => {
    const raw = JSON.stringify([{ ...story('8'), ...change }, story('7')]);
    expect(
      create({ [SAVED_KEY]: raw })
        .stories()
        .map((item) => item.id),
    ).toEqual(['7']);
  });

  it.each(['{not json', '{"id":"1"}', '"text"'])('starts empty for %s', (raw) => {
    expect(create({ [SAVED_KEY]: raw }).count()).toBe(0);
  });
});

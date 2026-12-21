import { computed, Injectable, signal } from '@angular/core';
import { readStored, writeStored } from '../../../core/stored-value';
import { PollResults, StoryItem, StoryType } from './stories.models';

/** The localStorage key that holds the saved stories. */
export const SAVED_KEY = 'newsfeed.saved';

const STRING_FIELDS = ['id', 'title', 'author', 'time', 'discussionUrl'];
const NUMBER_FIELDS = ['rank', 'points', 'commentCount'];
const STORY_TYPES: unknown[] = ['Story', 'Job', 'Poll'] satisfies StoryType[];

/** A saved entry as an older version wrote it: it can lack `type` and `poll`. */
type StoredStory = Omit<StoryItem, 'type' | 'poll'> & {
  type?: StoryType;
  poll?: PollResults | null;
};

function isStringOrNull(value: unknown): boolean {
  return value === null || typeof value === 'string';
}

function isPollOption(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record['id'] === 'string' &&
    typeof record['text'] === 'string' &&
    typeof record['votes'] === 'number'
  );
}

function isPollResults(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record['optionCount'] === 'number' &&
    Array.isArray(record['options']) &&
    record['options'].every(isPollOption)
  );
}

function isSavedShape(value: unknown): value is StoredStory {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    STRING_FIELDS.every((field) => typeof record[field] === 'string') &&
    NUMBER_FIELDS.every((field) => typeof record[field] === 'number') &&
    isStringOrNull(record['url']) &&
    isStringOrNull(record['text']) &&
    typeof record['isTrending'] === 'boolean' &&
    (record['type'] === undefined || STORY_TYPES.includes(record['type'])) &&
    (record['poll'] === undefined || record['poll'] === null || isPollResults(record['poll']))
  );
}

function readSaved(): StoryItem[] {
  const raw = readStored(SAVED_KEY);
  if (raw === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(isSavedShape).map((story) => ({
        ...story,
        type: story.type ?? 'Story',
        poll: story.poll ?? null,
      }));
    }
  } catch {
    return [];
  }
  return [];
}

/** The stories that the user saved, newest save first. The list persists in localStorage. */
@Injectable({ providedIn: 'root' })
export class SavedStore {
  private readonly saved = signal<StoryItem[]>(readSaved());
  private readonly ids = computed(() => new Set(this.saved().map((story) => story.id)));

  /** The saved stories, the most recently saved first. */
  readonly stories = this.saved.asReadonly();

  /** The number of saved stories. */
  readonly count = computed(() => this.saved().length);

  /** Saves the story, or removes it when it is already saved. Returns true when the story is saved now. */
  toggle(story: StoryItem): boolean {
    if (this.isSaved(story.id)) {
      this.remove(story.id);
      return false;
    }
    this.update([story, ...this.saved()]);
    return true;
  }

  /** Tells whether a story is saved. Read it in a computed or a template to follow changes. */
  isSaved(id: string): boolean {
    return this.ids().has(id);
  }

  /** Removes a saved story. An unknown id changes nothing. */
  remove(id: string): void {
    this.update(this.saved().filter((story) => story.id !== id));
  }

  private update(stories: StoryItem[]): void {
    this.saved.set(stories);
    writeStored(SAVED_KEY, JSON.stringify(stories));
  }
}

import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { arrangeSaved, savedPage, savedPageCount, StoryListing } from './saved-list';
import { SavedStore } from './saved.store';
import { StoriesStore } from './stories.store';

/** One page of the saved stories, filtered and sorted by the query of the feed. */
@Injectable({ providedIn: 'root' })
export class SavedView {
  private readonly store = inject(StoriesStore);
  private readonly saved = inject(SavedStore);
  private readonly requested = linkedSignal({
    source: () => this.store.query(),
    computation: () => 1,
  });
  private readonly arranged = computed(() => {
    const { sort, trending, hasLink } = this.store.query();
    return arrangeSaved(this.saved.stories(), { search: '', sort, trending, hasLink });
  });

  /** The page number that is shown. A query change resets it to 1. */
  readonly page = computed(() =>
    Math.min(this.requested(), savedPageCount(this.arranged().length)),
  );

  /** The stories of the current page. */
  readonly listing = computed<StoryListing>(() => savedPage(this.arranged(), this.page()));

  /** Shows a page. */
  goToPage(page: number): void {
    this.requested.set(page);
  }
}

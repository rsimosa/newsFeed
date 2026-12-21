import { Location } from '@angular/common';
import {
  computed,
  effect,
  inject,
  Injectable,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, filter, Subject } from 'rxjs';
import { StoriesApiClient } from './stories-api-client';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { queryFromParams, queryToParams } from './stories-query';
import { Feed, SortOrder, StoriesQuery, StoriesResponse, StoriesStatus } from './stories.models';

const SEARCH_DEBOUNCE_MS = 300;
const AUTHOR_PATH_PREFIX = '/authors/';

/**
 * Holds the stories list state. The URL query is the source of truth: each change goes
 * through a navigation, and the new URL loads the data. A new query cancels the request in flight.
 * Navigation adds a history entry, so Back returns to the previous page. The debounced typing
 * replaces the entry instead, so a burst of keystrokes does not fill the history.
 */
@Injectable({ providedIn: 'root' })
export class StoriesStore {
  private readonly api = inject(StoriesApiClient);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap, {
    requireSync: true,
  });
  private readonly typed = new Subject<string>();
  private readonly resource = rxResource({
    params: () => {
      if (this.paused()) {
        return undefined;
      }
      return this.query();
    },
    stream: ({ params }) => this.api.stories(params),
  });

  /**
   * When true, the store does not load. The last page stays. The Saved view and the author page
   * set it. It starts true on an author path, because the author page loads after the store.
   */
  readonly paused = signal(inject(Location).path().startsWith(AUTHOR_PATH_PREFIX));

  /** The current query, read from the URL. */
  readonly query = computed<StoriesQuery>(() => queryFromParams(this.params()));

  /** The text in the search box. It follows the URL when the URL changes. */
  readonly searchText = linkedSignal(() => this.query().search);

  /**
   * The last page of stories that loaded. It stays while a new query loads, so the table keeps
   * its rows. It is undefined before the first load and after an error.
   */
  readonly result = linkedSignal<
    { failed: boolean; value: StoriesResponse | undefined },
    StoriesResponse | undefined
  >({
    source: () => {
      const failed = this.resource.status() === 'error';
      if (!failed && this.resource.hasValue()) {
        return { failed, value: this.resource.value() };
      }
      return { failed, value: undefined };
    },
    computation: (source, previous) => {
      if (source.failed) {
        return undefined;
      }
      return source.value ?? previous?.value;
    },
  });

  /** The time of the snapshot of the last page that loaded, or undefined before the first load. */
  readonly updatedAt = computed<string | undefined>(() => this.result()?.updatedAt);

  /** Whether the last page that loaded comes from the last good snapshot, because Hacker News did not answer. */
  readonly isStale = computed<boolean>(() => this.result()?.isStale ?? false);

  /** Whether the request is loading (no page yet), loaded (a page exists), or failed. */
  readonly status = computed<StoriesStatus>(() => {
    if (this.resource.status() === 'error') {
      return 'error';
    }
    if (this.result() === undefined) {
      return 'loading';
    }
    return 'loaded';
  });

  /** Whether a request is in flight while the table shows an earlier page. */
  readonly refreshing = computed<boolean>(
    () => this.resource.isLoading() && this.result() !== undefined,
  );

  /** Whether the last request loaded a page with no stories. */
  readonly isEmpty = computed(
    () => this.status() === 'loaded' && this.result()?.items.length === 0,
  );

  /** The failure of the last request, or undefined. */
  readonly error = computed<ApiError | undefined>(() => {
    if (this.resource.status() !== 'error') {
      return undefined;
    }
    return toApiError(this.resource.error());
  });

  constructor() {
    this.typed
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        filter((text) => text !== this.query().search),
        takeUntilDestroyed(),
      )
      .subscribe((text) => this.navigate({ ...this.query(), search: text, page: 1 }, true));
    effect(() => {
      const hasType = this.params().has('type');
      const onJobs = this.query().feed === 'Job';
      if (hasType && onJobs) {
        // Jobs have no polls, so a shared link with both gets the type removed from the address bar.
        untracked(() => this.navigate(this.query(), true));
      }
    });
  }

  /** Shows the text at once. After 300 ms without typing, it searches and goes to page 1. */
  setSearch(text: string): void {
    this.searchText.set(text);
    this.typed.next(text);
  }

  /** Changes the feed and goes to page 1. The navigation adds a history entry. */
  setFeed(feed: Feed): void {
    this.navigate({ ...this.query(), feed, page: 1 }, false);
  }

  /** Changes the trending filter and goes to page 1. The navigation adds a history entry. */
  setTrending(trending: boolean): void {
    this.navigate({ ...this.query(), trending, page: 1 }, false);
  }

  /** Changes the type filter and goes to page 1. The navigation adds a history entry. */
  setType(type: StoriesQuery['type']): void {
    this.navigate({ ...this.query(), type, page: 1 }, false);
  }

  /** Changes the order and goes to page 1. The navigation adds a history entry. */
  setSort(sort: SortOrder): void {
    this.navigate({ ...this.query(), sort, page: 1 }, false);
  }

  /** Changes the link filter and goes to page 1. The navigation adds a history entry. */
  setHasLink(hasLink: boolean): void {
    this.navigate({ ...this.query(), hasLink, page: 1 }, false);
  }

  /** Goes to a page. The navigation adds a history entry. */
  goToPage(page: number): void {
    this.navigate({ ...this.query(), page }, false);
  }

  /** Loads the stories again. A new answer clears the error. */
  retry(): void {
    this.api.clear();
    this.resource.reload();
  }

  private navigate(query: StoriesQuery, replaceUrl: boolean): void {
    void this.router.navigate([], { queryParams: queryToParams(query), replaceUrl });
  }
}

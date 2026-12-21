import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, filter, Subject } from 'rxjs';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { StoriesResponse, StoriesStatus } from '../../stories/data/stories.models';
import { authorQueryFromParams, authorQueryToParams } from './author-query';
import { AuthorProfile, AuthorQuery } from './author.models';
import { AuthorsApiClient } from './authors-api-client';

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Holds the state of the author page: the profile and one page of the stories of the author.
 * The page provides it, so each page has its own store. The route gives the id and the URL query
 * gives the page and the search. The profile loads again only when the id changes, so a new page
 * or search loads the stories alone.
 */
@Injectable()
export class AuthorStore {
  private readonly api = inject(AuthorsApiClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams = toSignal(this.route.paramMap, { requireSync: true });
  private readonly queryParams = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly typed = new Subject<string>();
  private readonly profileResource = rxResource({
    params: () => this.id(),
    stream: ({ params }) => this.api.profile(params),
  });
  private readonly storiesResource = rxResource({
    params: () => ({ id: this.id(), query: this.query() }),
    stream: ({ params }) => this.api.stories(params.id, params.query),
  });

  /** The author id, read from the route parameter id. */
  readonly id = computed<string>(() => this.routeParams().get('id') ?? '');

  /** The current query, read from the URL. */
  readonly query = computed<AuthorQuery>(() => authorQueryFromParams(this.queryParams()));

  /** The text in the search box. It follows the URL when the URL changes. */
  readonly searchText = linkedSignal(() => this.query().search);

  /** The profile of the author, or undefined while it loads and after an error. */
  readonly profile = computed<AuthorProfile | undefined>(() => {
    if (this.profileResource.hasValue()) {
      return this.profileResource.value();
    }
    return undefined;
  });

  /**
   * The last page of stories that loaded for this author. It stays while a new query loads, so the
   * list keeps its rows. It is undefined before the first load, after an error, and for a new author.
   */
  readonly result = linkedSignal<
    { id: string; failed: boolean; value: StoriesResponse | undefined },
    StoriesResponse | undefined
  >({
    source: () => {
      const id = this.id();
      const failed = this.storiesResource.status() === 'error';
      if (!failed && this.storiesResource.hasValue()) {
        return { id, failed, value: this.storiesResource.value() };
      }
      return { id, failed, value: undefined };
    },
    computation: (source, previous) => {
      if (source.failed) {
        return undefined;
      }
      if (source.value !== undefined) {
        return source.value;
      }
      if (previous?.source.id === source.id) {
        return previous.value;
      }
      return undefined;
    },
  });

  /** Whether the profile is loading, loaded, or failed. */
  readonly status = computed<StoriesStatus>(() => {
    if (this.profileResource.status() === 'error') {
      return 'error';
    }
    if (this.profile() === undefined) {
      return 'loading';
    }
    return 'loaded';
  });

  /** Whether the stories are loading (no page yet), loaded (a page exists), or failed. */
  readonly listStatus = computed<StoriesStatus>(() => {
    if (this.storiesResource.status() === 'error') {
      return 'error';
    }
    if (this.result() === undefined) {
      return 'loading';
    }
    return 'loaded';
  });

  /** Whether a request for stories is in flight while the list shows an earlier page. */
  readonly refreshing = computed<boolean>(
    () => this.storiesResource.isLoading() && this.result() !== undefined,
  );

  /** The failure of the profile or, when the profile loaded, of the stories. It is undefined when there is none. */
  readonly error = computed<ApiError | undefined>(() => {
    if (this.profileResource.status() === 'error') {
      return toApiError(this.profileResource.error());
    }
    if (this.storiesResource.status() === 'error') {
      return toApiError(this.storiesResource.error());
    }
    return undefined;
  });

  constructor() {
    this.typed
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        filter((text) => text !== this.query().search),
        takeUntilDestroyed(),
      )
      .subscribe((text) => this.navigate({ ...this.query(), search: text, page: 1 }, true));
  }

  /** Shows the text at once. After 300 ms without typing, it searches and goes to page 1. */
  setSearch(text: string): void {
    this.searchText.set(text);
    this.typed.next(text);
  }

  /** Goes to a page. The navigation adds a history entry. */
  goToPage(page: number): void {
    this.navigate({ ...this.query(), page }, false);
  }

  /** Loads the profile and the stories again. A new answer clears the error. */
  retry(): void {
    this.profileResource.reload();
    this.storiesResource.reload();
  }

  private navigate(query: AuthorQuery, replaceUrl: boolean): void {
    void this.router.navigate([], { queryParams: authorQueryToParams(query), replaceUrl });
  }
}

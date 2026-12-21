import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { StoriesApiClient } from './stories-api-client';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { StoriesResponse, StoriesStatus } from './stories.models';

/**
 * Holds the stories list state. It loads the stories when it is created. Components read
 * the state from the store and never call the API client.
 */
@Injectable({ providedIn: 'root' })
export class StoriesStore {
  private readonly api = inject(StoriesApiClient);
  private readonly resource = rxResource({
    stream: () => this.api.stories(),
  });

  /** The last page of stories that loaded, or undefined before the first load and after an error. */
  readonly result = computed<StoriesResponse | undefined>(() => {
    if (this.resource.status() === 'error' || !this.resource.hasValue()) {
      return undefined;
    }
    return this.resource.value();
  });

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

  /** Loads the stories again. A new answer clears the error. */
  retry(): void {
    this.resource.reload();
  }
}

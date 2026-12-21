import { InjectionToken } from '@angular/core';

/** The base path of the versioned API. It is the only place that holds the path. */
export const API_BASE = '/api/v1';

/** The pause before the first retry of a request. Each next retry waits one more step. Tests set it to 0. */
export const RETRY_DELAY_MS = new InjectionToken<number>('RETRY_DELAY_MS', {
  providedIn: 'root',
  factory: () => 400,
});

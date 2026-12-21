import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, retry, throwError, timer } from 'rxjs';
import { API_BASE, RETRY_DELAY_MS } from './api-config';

const RETRY_COUNT = 2;
const TRANSIENT_STATUSES = new Set([0, 502, 503, 504]);

/**
 * The one door to the API for every feature. It puts the versioned base path in front of a path
 * and runs a request again, up to two times, when it fails with no answer, 502, 503, or 504.
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly retryDelayMs = inject(RETRY_DELAY_MS);

  /**
   * Gets a path of the API as JSON. A failure with a retry status waits, then tries again, up to
   * `retries` times. A call that the reader started by hand passes 0, because the API already
   * retries the web service and each extra wait is long.
   */
  get<T>(path: string, params?: HttpParams, retries = RETRY_COUNT): Observable<T> {
    return this.http.get<T>(`${API_BASE}${path}`, { params }).pipe(
      retry({
        count: retries,
        delay: (error: unknown, attempt) => {
          if (error instanceof HttpErrorResponse && TRANSIENT_STATUSES.has(error.status)) {
            return timer(this.retryDelayMs * attempt);
          }
          return throwError(() => error);
        },
      }),
    );
  }
}

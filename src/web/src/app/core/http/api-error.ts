import { HttpErrorResponse } from '@angular/common/http';

/** A failed API request, reduced to the kinds that the UI shows. */
export interface ApiError {
  kind: 'unavailable' | 'rateLimited' | 'notFound' | 'unknown';
  retryAfterSeconds: number | null;
}

const UNAVAILABLE = 503;
const RATE_LIMITED = 429;
const NOT_FOUND = 404;

function retryAfterSeconds(error: HttpErrorResponse): number | null {
  const value = error.headers.get('Retry-After');
  if (value !== null && /^\d+$/.test(value)) {
    return Number(value);
  }
  return null;
}

function findHttpError(error: unknown): HttpErrorResponse | undefined {
  if (error instanceof HttpErrorResponse) {
    return error;
  }
  if (error instanceof Error && error.cause instanceof HttpErrorResponse) {
    return error.cause;
  }
  return undefined;
}

/**
 * Reduces a failed request to an ApiError.
 * The status 503 is unavailable and 429 is rateLimited. Both read the Retry-After header. 404 is notFound. Others are unknown.
 */
export function toApiError(error: unknown): ApiError {
  const http = findHttpError(error);
  if (http?.status === UNAVAILABLE) {
    return { kind: 'unavailable', retryAfterSeconds: retryAfterSeconds(http) };
  }
  if (http?.status === RATE_LIMITED) {
    return { kind: 'rateLimited', retryAfterSeconds: retryAfterSeconds(http) };
  }
  if (http?.status === NOT_FOUND) {
    return { kind: 'notFound', retryAfterSeconds: null };
  }
  return { kind: 'unknown', retryAfterSeconds: null };
}

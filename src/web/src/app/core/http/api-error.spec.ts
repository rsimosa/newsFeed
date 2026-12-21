import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { toApiError } from './api-error';

function failure(status: number, retryAfter?: string): HttpErrorResponse {
  let headers = new HttpHeaders();
  if (retryAfter !== undefined) {
    headers = headers.set('Retry-After', retryAfter);
  }
  return new HttpErrorResponse({ status, headers });
}

describe('toApiError', () => {
  it.each([
    ['503 to unavailable and reads Retry-After', 503, '12', 'unavailable', 12],
    ['429 to rateLimited and reads Retry-After', 429, '5', 'rateLimited', 5],
    [
      '503 to unavailable without a retry delay when the header is missing',
      503,
      undefined,
      'unavailable',
      null,
    ],
    ['404 to notFound with no retry delay', 404, '5', 'notFound', null],
    ['another status to unknown', 500, undefined, 'unknown', null],
  ])('maps %s', (_name, status, retryAfter, kind, retryAfterSeconds) => {
    expect(toApiError(failure(status, retryAfter))).toEqual({ kind, retryAfterSeconds });
  });

  it.each(['abc12', '12abc', 'abc', ''])('has no retry delay for Retry-After %s', (value) => {
    expect(toApiError(failure(429, value)).retryAfterSeconds).toBeNull();
  });

  it('finds the HTTP error in the cause of an Error', () => {
    const error = new Error('wrapped', { cause: failure(503, '7') });
    expect(toApiError(error)).toEqual({ kind: 'unavailable', retryAfterSeconds: 7 });
  });

  it('maps an Error without an HTTP cause to unknown', () => {
    const error = new Error('plain', { cause: { status: 503 } });
    expect(toApiError(error).kind).toBe('unknown');
  });

  it.each([null, undefined, 'text', { status: 503 }])('maps %j to unknown', (value) => {
    expect(toApiError(value)).toEqual({ kind: 'unknown', retryAfterSeconds: null });
  });
});

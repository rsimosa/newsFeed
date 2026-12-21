import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { API_BASE } from '../http/api-config';
import { HumanCheck } from './human-check';

const FORBIDDEN = 403;
const SESSION_PATH = `${API_BASE}/session`;

/**
 * Makes sure that the browser has a session before a call to the API. When the API answers 403,
 * it opens a new session and sends the call once more. The session calls themselves are not changed.
 */
export const humanCheckInterceptor: HttpInterceptorFn = (request, next) => {
  const isApiCall = request.url.startsWith(`${API_BASE}/`);
  if (!isApiCall || request.url.startsWith(SESSION_PATH)) {
    return next(request);
  }
  const check = inject(HumanCheck);
  return from(check.ensure()).pipe(
    switchMap(() => next(request)),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === FORBIDDEN) {
        return from(check.renew()).pipe(switchMap(() => next(request)));
      }
      return throwError(() => error);
    }),
  );
};

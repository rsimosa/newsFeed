import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { API_BASE } from '../http/api-config';
import { HumanCheck } from './human-check';

const SESSION_PATH = `${API_BASE}/session`;

/**
 * Makes sure that the session call is done before a call to the API. The session call itself
 * and the paths outside the API are not changed. When the session call fails, the call fails with that error.
 */
export const humanCheckInterceptor: HttpInterceptorFn = (request, next) => {
  const isApiCall = request.url.startsWith(`${API_BASE}/`);
  if (!isApiCall || request.url.startsWith(SESSION_PATH)) {
    return next(request);
  }
  return from(inject(HumanCheck).ensure()).pipe(switchMap(() => next(request)));
};

import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { StoriesResponse } from '../../stories/data/stories.models';
import { AuthorProfile, AuthorQuery } from './author.models';

/** Calls the author endpoints through the shared API client. It keeps no cache: each call makes a request. */
@Injectable({ providedIn: 'root' })
export class AuthorsApiClient {
  private readonly api = inject(ApiClient);

  /** Gets the profile of an author. The id is encoded in the path. */
  profile(id: string): Observable<AuthorProfile> {
    return this.api.get<AuthorProfile>(`/authors/${encodeURIComponent(id)}`);
  }

  /** Gets one page of the stories of an author. The parameter search is sent only when it is not empty. */
  stories(id: string, query: AuthorQuery): Observable<StoriesResponse> {
    let params = new HttpParams().set('page', query.page).set('pageSize', query.pageSize);
    if (query.search !== '') {
      params = params.set('search', query.search);
    }
    return this.api.get<StoriesResponse>(`/authors/${encodeURIComponent(id)}/stories`, params);
  }
}

import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { StoriesQuery, StoriesResponse } from './stories.models';

/** Calls the stories endpoints through the shared API client. */
@Injectable({ providedIn: 'root' })
export class StoriesApiClient {
  private readonly api = inject(ApiClient);

  /** Gets one page of stories of a feed from the API. */
  stories(query: StoriesQuery): Observable<StoriesResponse> {
    const params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize)
      .set('feed', query.feed);
    return this.api.get<StoriesResponse>(`/stories?${params.toString()}`);
  }
}

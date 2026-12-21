import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { StoriesResponse } from './stories.models';

/** Calls the stories endpoints through the shared API client. */
@Injectable({ providedIn: 'root' })
export class StoriesApiClient {
  private readonly api = inject(ApiClient);

  /** Gets the stories from the API. */
  stories(): Observable<StoriesResponse> {
    return this.api.get<StoriesResponse>('/stories');
  }
}

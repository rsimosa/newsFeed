import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { StoriesQuery, StoriesResponse } from './stories.models';

const FRESH_FOR_MS = 300_000;
const MIN_KEEP_MS = 5_000;
const MAX_ENTRIES = 40;
const STORAGE_KEY = 'newsfeed.pages';

interface CachedPage {
  expiresAt: number;
  response: StoriesResponse;
}

function loadPages(): Map<string, CachedPage> {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      return new Map(JSON.parse(stored) as [string, CachedPage][]);
    }
  } catch {
    return new Map();
  }
  return new Map();
}

/** Calls the stories endpoints through the shared API client. A page stays cached until its data is older than the server fresh time. */
@Injectable({ providedIn: 'root' })
export class StoriesApiClient {
  private readonly api = inject(ApiClient);
  private readonly pages = loadPages();

  /** Gets one page of stories of a feed. A page that the cache holds comes without a request. The parameter trending is sent only when it filters. */
  stories(query: StoriesQuery): Observable<StoriesResponse> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize)
      .set('feed', query.feed);
    if (query.trending) {
      params = params.set('trending', true);
    }
    const key = params.toString();
    const cached = this.pages.get(key);
    if (cached !== undefined && cached.expiresAt > Date.now()) {
      return of(cached.response);
    }
    return this.api
      .get<StoriesResponse>(`/stories?${key}`)
      .pipe(tap((response) => this.keep(key, response)));
  }

  /** Forgets every cached page, so the next call asks the API. */
  clear(): void {
    this.pages.clear();
    this.save();
  }

  private keep(key: string, response: StoriesResponse): void {
    const now = Date.now();
    const syncedAt = Date.parse(response.updatedAt.replace(/(\.\d{3})\d+/, '$1'));
    const expiresAt = Math.max(syncedAt + FRESH_FOR_MS, now + MIN_KEEP_MS);
    this.pages.set(key, { expiresAt, response });
    for (const [oldKey, page] of this.pages) {
      if (page.expiresAt <= now || this.pages.size > MAX_ENTRIES) {
        this.pages.delete(oldKey);
      }
    }
    this.save();
  }

  private save(): void {
    const entries = [...this.pages];
    if (!this.persist(entries)) {
      this.persist(entries.slice(Math.ceil(entries.length / 2)));
    }
  }

  private persist(entries: [string, CachedPage][]): boolean {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      return true;
    } catch {
      return false;
    }
  }
}

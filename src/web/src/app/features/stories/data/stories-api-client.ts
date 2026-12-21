import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { CommentsResponse, SortOrder, StoriesQuery, StoriesResponse } from './stories.models';

const API_SORT: Record<SortOrder, string> = {
  rank: 'Rank',
  newest: 'Newest',
  points: 'Points',
  comments: 'Comments',
};

const FRESH_FOR_MS = 300_000;
const MIN_KEEP_MS = 5_000;
const MAX_ENTRIES = 40;
const STORAGE_KEY = 'newsfeed.pages';
const COMMENTS_FRESH_FOR_MS = 300_000;

interface CachedPage {
  expiresAt: number;
  response: StoriesResponse;
}

interface CachedComments {
  expiresAt: number;
  response: CommentsResponse;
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
  private readonly commentsByStory = new Map<string, CachedComments>();

  /** Gets one page of stories of a feed. A page that the cache holds comes without a request. The parameters search, trending, hasLink and type are sent only when they filter. */
  stories(query: StoriesQuery): Observable<StoriesResponse> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize)
      .set('sort', API_SORT[query.sort])
      .set('feed', query.feed);
    if (query.search !== '') {
      params = params.set('search', query.search);
    }
    if (query.trending) {
      params = params.set('trending', true);
    }
    if (query.hasLink) {
      params = params.set('hasLink', true);
    }
    if (query.type !== null) {
      params = params.set('type', query.type);
    }
    const key = params.toString();
    const cached = this.pages.get(key);
    if (cached !== undefined && cached.expiresAt > Date.now()) {
      return of(cached.response);
    }
    return this.api
      .get<StoriesResponse>('/stories', params)
      .pipe(tap((response) => this.keep(key, response)));
  }

  /** Forgets every cached page and every cached comment list, so the next call asks the API. */
  clear(): void {
    this.pages.clear();
    this.commentsByStory.clear();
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

  /** Gets the first comments of a story. They stay cached for five minutes. A failed request is not cached. */
  comments(storyId: string): Observable<CommentsResponse> {
    const cached = this.commentsByStory.get(storyId);
    if (cached !== undefined && cached.expiresAt > Date.now()) {
      return of(cached.response);
    }
    return this.api
      .get<CommentsResponse>(`/stories/${encodeURIComponent(storyId)}/comments`, undefined, 0)
      .pipe(tap((response) => this.keepComments(storyId, response)));
  }

  private keepComments(storyId: string, response: CommentsResponse): void {
    this.commentsByStory.delete(storyId);
    this.commentsByStory.set(storyId, { expiresAt: Date.now() + COMMENTS_FRESH_FOR_MS, response });
    for (const oldKey of this.commentsByStory.keys()) {
      if (this.commentsByStory.size <= MAX_ENTRIES) {
        break;
      }
      this.commentsByStory.delete(oldKey);
    }
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  computed,
} from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorWarningCircle } from '@ng-icons/phosphor-icons/regular';
import { LoadingScreen } from '../../shared/loading-screen/loading-screen';
import { Pager } from '../../shared/pager/pager';
import { SearchField } from '../../shared/search-field/search-field';
import { EmptyState } from './components/empty-state';
import { ErrorState } from './components/error-state';
import { FeedChips } from './components/feed-chips';
import { SortSelect } from './components/sort-select';
import { StoryTable } from './components/story-table';
import { StoryTableSkeleton } from './components/story-table-skeleton';
import { StoryListing } from './data/saved-list';
import { SavedView } from './data/saved-view';
import { PAGE_SIZE } from './data/stories.models';
import { SEARCH_MAX_LENGTH } from './data/stories-query';
import { StoriesStore } from './data/stories.store';
import { UpdatedTime } from './data/updated-time';

const SLOW_AFTER_MS = 150;

/** The view that the page shows: the live feed, or the saved stories. */
type View = 'Feed' | 'Saved';

/** The stories page: the heading, the toolbar, the list container, the story table, the skeleton, the pager, and the loading screen of the first load. */
@Component({
  selector: 'app-stories',
  imports: [
    EmptyState,
    ErrorState,
    FeedChips,
    LoadingScreen,
    NgIcon,
    Pager,
    SearchField,
    SortSelect,
    StoryTable,
    StoryTableSkeleton,
  ],
  providers: [provideIcons({ phosphorWarningCircle })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--page-size]': 'pageSize' },
  template: `
    @if (showLoadingScreen()) {
      <app-loading-screen animate.leave="screen-leave" />
    }
    @if (store.isStale()) {
      <p class="stale" role="status">
        <ng-icon name="phosphorWarningCircle" aria-hidden="true" />
        <span>{{ stale() }}</span>
      </p>
    }
    <h1 class="visually-hidden">{{ pageTitle() }}</h1>
    <div class="toolbar">
      <p class="summary" aria-hidden="true">
        @if (showPager()) {
          {{ summary() }}
        }
      </p>
      <app-feed-chips class="chips" [showSaved]="isSaved()" (showSavedChange)="setSaved($event)" />
      <div class="tools">
        <app-search-field
          class="search"
          inputId="search-input"
          [value]="store.searchText()"
          [label]="searchLabel()"
          [placeholder]="searchPlaceholder()"
          [clearLabel]="searchClear()"
          [maxLength]="searchMaxLength"
          (valueChange)="store.setSearch($event)"
        />
        <app-sort-select class="sort" [busy]="isBusy()" />
      </div>
    </div>
    <div class="card">
      <div id="stories-list" tabindex="-1" [class.compact]="showError() || isSaved()">
        @if (showSkeleton()) {
          <app-story-table-skeleton />
        } @else if (showError()) {
          <app-error-state />
        } @else if (showEmpty()) {
          <app-empty-state [savedEmpty]="isSaved()" />
        } @else {
          @let current = listing();
          @if (current) {
            <app-story-table
              [stories]="current.items"
              [firstRank]="firstRank()"
              [caption]="summary()"
              [busy]="isBusy()"
            />
          }
        }
      </div>
      @if (showPager()) {
        <div class="pager-bar">
          <app-pager
            [page]="page()"
            [pageCount]="pageCount()"
            [summary]="pagerSummary()"
            [busy]="isBusy()"
            (pageChange)="onPageChange($event)"
          />
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 24px;
      --row-height: 72px;
      --head-height: 41px;
      --list-min-height: calc(var(--head-height) + var(--page-size) * var(--row-height));
    }

    @media (max-width: 899px) {
      :host {
        gap: 16px;
        --row-height: 150px;
        --head-height: 0px;
        --list-min-height: 15rem;
        padding-block-end: calc(4.5rem + env(safe-area-inset-bottom));
      }
    }

    .summary {
      margin: 0;
      color: var(--color-on-surface-variant);
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 16px;
      min-height: 16px;
    }

    .stale {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin: 0;
      padding: var(--space-2) var(--space-3);
      background: var(--color-surface-lowest);
      border: 1px solid var(--color-secondary);
      border-radius: var(--radius);
      color: var(--color-on-surface);
      font-size: 14px;
    }

    .stale ng-icon {
      flex: none;
      color: var(--color-secondary);
      font-size: 20px;
    }

    .toolbar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas:
        'summary search'
        'chips sort';
      align-items: center;
      gap: var(--space-4);
    }

    .summary {
      grid-area: summary;
    }

    .chips {
      grid-area: chips;
      min-width: 0;
    }

    .tools {
      display: contents;
    }

    .search {
      grid-area: search;
      width: 288px;
    }

    .sort {
      grid-area: sort;
    }

    .card {
      border: 1px solid var(--color-outline-variant);
      border-radius: var(--radius-lg);
      background: var(--color-surface-lowest);
      overflow: clip;
    }

    .pager-bar {
      padding: var(--space-2) var(--space-4);
      padding-bottom: max(var(--space-2), env(safe-area-inset-bottom));
      border-top: 1px solid var(--color-outline-variant);
      background: color-mix(in srgb, var(--color-surface-low) 60%, var(--color-surface-lowest));
    }

    #stories-list:focus {
      outline: none;
    }

    #stories-list {
      min-height: var(--list-min-height);
    }

    #stories-list.compact {
      min-height: 0;
    }

    @media (max-width: 1199px) {
      .toolbar {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: var(--space-3);
      }

      .tools {
        display: flex;
        align-items: center;
        gap: var(--space-3);
      }

      .search {
        flex: 1;
        min-width: 0;
      }
    }

    @media (max-width: 599px) {
      .tools {
        flex-direction: column;
        align-items: stretch;
        gap: var(--space-2);
      }

      .search {
        flex: none;
      }

      .tools .sort {
        width: 100%;
      }
    }

    @media (max-width: 899px) {
      .card {
        border: 0;
        background: transparent;
        overflow: visible;
      }

      .search {
        width: 100%;
        min-width: 0;
      }

      .pager-bar {
        backdrop-filter: blur(8px);
        box-shadow: 0 -4px 12px color-mix(in srgb, var(--color-on-surface) 8%, transparent);
        position: fixed;
        inset-inline: 0;
        inset-block-end: 0;
        z-index: 2;
      }
    }
  `,
})
export class Stories {
  private readonly updatedTime = inject(UpdatedTime);
  protected readonly store = inject(StoriesStore);
  private readonly savedView = inject(SavedView);

  protected readonly view = signal<View>('Feed');
  protected readonly isSaved = computed(() => this.view() === 'Saved');
  protected readonly pageTitle = translateSignal('page.title');
  protected readonly stale = translateSignal('header.stale', { time: this.updatedTime.time });
  protected readonly searchMaxLength = SEARCH_MAX_LENGTH;
  protected readonly searchLabel = translateSignal('search.label');
  protected readonly searchPlaceholder = translateSignal('search.placeholder');
  protected readonly searchClear = translateSignal('search.clear');
  private readonly hasLoaded = signal(false);

  /** The stories to show: a page from the API, or a page of the saved stories. */
  protected readonly listing = computed<StoryListing | undefined>(() => {
    if (this.isSaved()) {
      return this.savedView.listing();
    }
    const result = this.store.result();
    if (result === undefined) {
      return undefined;
    }
    return { items: result.items, total: result.total, pageCount: result.pageCount };
  });
  protected readonly page = computed(() => {
    if (this.isSaved()) {
      return this.savedView.page();
    }
    return this.store.query().page;
  });
  protected readonly pageCount = computed(() => this.listing()?.pageCount ?? 0);
  private readonly total = computed(() => this.listing()?.total ?? 0);
  protected readonly isBusy = computed(() => !this.isSaved() && this.store.refreshing());
  private readonly isSlow = signal(false);
  protected readonly showSkeleton = computed(
    () => !this.isSaved() && (this.store.status() === 'loading' || this.isSlow()),
  );
  protected readonly pageSize = PAGE_SIZE;
  protected readonly showError = computed(() => !this.isSaved() && this.store.status() === 'error');
  protected readonly showEmpty = computed(() => {
    if (this.isSaved()) {
      return this.total() === 0;
    }
    return this.store.isEmpty();
  });
  protected readonly showLoadingScreen = computed(() => !this.hasLoaded());
  protected readonly showPager = computed(() => this.total() > 0);
  protected readonly firstRank = computed(() => {
    if (this.isSaved()) {
      return this.listing()?.items[0]?.rank ?? 1;
    }
    const result = this.store.result();
    if (result === undefined) {
      return 1;
    }
    return (result.page - 1) * result.pageSize + 1;
  });
  protected readonly pagerSummary = translateSignal('paging.summary', {
    page: this.page,
    pageCount: this.pageCount,
    total: this.total,
  });
  protected readonly summary = translateSignal('table.caption', {
    from: this.firstRank,
    to: computed(() => this.firstRank() + (this.listing()?.items.length ?? 1) - 1),
    total: this.total,
  });

  constructor() {
    effect(() => {
      if (this.store.status() !== 'loading') {
        this.hasLoaded.set(true);
      }
    });
    effect((onCleanup) => {
      if (!this.isBusy()) {
        this.isSlow.set(false);
        return;
      }
      const timer = setTimeout(() => this.isSlow.set(true), SLOW_AFTER_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  /** Shows the saved stories, or the live feed. */
  protected setSaved(saved: boolean): void {
    if (saved) {
      this.view.set('Saved');
    } else {
      this.view.set('Feed');
    }
    this.store.paused.set(saved);
  }

  /** Shows a page. The pager keeps the focus. */
  protected onPageChange(page: number): void {
    if (this.isSaved()) {
      this.savedView.goToPage(page);
    } else {
      this.store.goToPage(page);
    }
  }
}

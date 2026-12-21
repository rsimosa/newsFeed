import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { translateSignal, TranslocoService } from '@jsverse/transloco';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  phosphorMagnifyingGlassMinus,
  phosphorWarningCircle,
} from '@ng-icons/phosphor-icons/regular';
import { formatRelativeTime } from '../../shared/format-relative-time';
import { linkify, TextPart } from '../../shared/linkify';
import { Pager } from '../../shared/pager/pager';
import { SearchField } from '../../shared/search-field/search-field';
import { StoryTable } from '../stories/components/story-table';
import { StoryTableSkeleton } from '../stories/components/story-table-skeleton';
import { SEARCH_MAX_LENGTH } from '../stories/data/stories-query';
import { StoriesStore } from '../stories/data/stories.store';
import { AuthorStore } from './data/author.store';

/** An about text with more characters than this gets a Read more button on a phone. */
const LONG_ABOUT = 200;

/**
 * The author page: the profile of one Hacker News author and a page of the stories of the author,
 * newest first, with search and paging. It provides its own AuthorStore. While it shows, it
 * pauses StoriesStore, because the shell loads the top list on every page.
 */
@Component({
  selector: 'app-author-page',
  imports: [MatButton, NgIcon, Pager, RouterLink, SearchField, StoryTable, StoryTableSkeleton],
  providers: [AuthorStore, provideIcons({ phosphorMagnifyingGlassMinus, phosphorWarningCircle })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--page-size]': 'pageSize' },
  template: `
    <a class="back" routerLink="/">{{ back() }}</a>
    @if (notFound()) {
      <div class="state-host">
        <div class="state" role="status">
          <span class="state-icon"
            ><ng-icon name="phosphorWarningCircle" aria-hidden="true"
          /></span>
          <p class="state-message">{{ notFoundText() }}</p>
        </div>
      </div>
    } @else {
      @let author = store.profile();
      <section class="profile">
        <div class="intro">
          <h1 #heading tabindex="-1">{{ store.id() }}</h1>
          @if (author) {
            @if (author.about) {
              <p
                #about
                class="about"
                [class.long]="longAbout()"
                [class.clamped]="longAbout() && !aboutOpen()"
                [style.--about-full.px]="aboutFull()"
              >
                @for (part of aboutParts(); track $index) {
                  @if (part.href !== null) {
                    <a [href]="part.href" target="_blank" rel="noopener noreferrer nofollow ugc">{{
                      part.text
                    }}</a>
                  } @else {
                    {{ part.text }}
                  }
                }
                @if (longAbout()) {
                  <button
                    type="button"
                    class="more"
                    [attr.aria-expanded]="aboutOpen()"
                    (click)="toggleAbout()"
                  >
                    {{ moreLabel() }}
                  </button>
                }
              </p>
            }
            <p class="meta">{{ joined() }}</p>
          } @else if (store.status() === 'loading') {
            <div class="profile-wait" aria-hidden="true">
              <span class="bar wide"></span>
              <span class="bar"></span>
            </div>
          }
        </div>
        @if (!author && store.status() === 'loading') {
          <div class="stats" aria-hidden="true">
            @for (tile of [0, 1, 2]; track tile) {
              <div class="tile">
                <span class="bar small"></span>
                <span class="bar value"></span>
              </div>
            }
          </div>
        }
        @if (author) {
          <dl class="stats">
            <div class="tile">
              <dt>{{ karmaLabel() }}</dt>
              <dd class="accent">{{ karma() }}</dd>
            </div>
            <div class="tile">
              <dt>{{ postsLabel() }}</dt>
              <dd>{{ posts() }}</dd>
            </div>
            <div class="tile">
              <dt>{{ ageLabel() }}</dt>
              <dd>{{ age() }}</dd>
            </div>
          </dl>
        }
      </section>
      @if (author?.isStale) {
        <p class="stale" role="status">
          <ng-icon name="phosphorWarningCircle" aria-hidden="true" />
          <span>{{ stale() }}</span>
        </p>
      }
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
      <p class="cap-note">{{ capNote() }}</p>
      <p class="visually-hidden" role="status">{{ loadingText() }}</p>
      <div class="card" [attr.aria-busy]="loading()">
        <div id="stories-list" tabindex="-1">
          @if (store.error()) {
            <div class="state-host" role="status">
              <div class="state">
                <span class="state-icon"
                  ><ng-icon name="phosphorWarningCircle" aria-hidden="true"
                /></span>
                <p class="state-message">{{ errorText() }}</p>
                <button matButton="filled" type="button" (click)="store.retry()">
                  {{ retry() }}
                </button>
              </div>
            </div>
          } @else if (store.listStatus() === 'loading') {
            <app-story-table-skeleton />
          } @else if (total() === 0) {
            <div class="state-host" role="status">
              <div class="state">
                <span class="state-icon"
                  ><ng-icon name="phosphorMagnifyingGlassMinus" aria-hidden="true"
                /></span>
                @if (store.query().search !== '') {
                  <p class="state-message">{{ noMatch() }}</p>
                  <button matButton="outlined" type="button" (click)="clearSearch()">
                    {{ searchClear() }}
                  </button>
                } @else {
                  <p class="state-message">{{ empty() }}</p>
                }
              </div>
            </div>
          } @else {
            <app-story-table
              [stories]="items()"
              [firstRank]="firstRank()"
              [caption]="caption()"
              [busy]="store.refreshing()"
              [linkAuthor]="false"
            />
          }
        </div>
        @if (total() > 0) {
          <div class="pager-bar">
            <app-pager
              [page]="store.query().page"
              [pageCount]="pageCount()"
              [summary]="pagerSummary()"
              [busy]="store.refreshing()"
              (pageChange)="store.goToPage($event)"
            />
          </div>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
      --row-height: 72px;
      --head-height: 41px;
      --list-min-height: calc(var(--head-height) + var(--page-size) * var(--row-height));
    }

    :host > * {
      max-width: 100%;
    }

    @media (max-width: 899px) {
      :host {
        --row-height: 120px;
        --head-height: 0px;
        --list-min-height: 15rem;
        padding-block-end: calc(4.5rem + env(safe-area-inset-bottom));
      }
    }

    .back {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      color: var(--color-link);
    }

    .profile {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
      align-self: stretch;
      padding: var(--space-4);
      border: 1px solid var(--color-outline-variant);
      border-radius: var(--radius-lg);
      background: var(--color-surface-lowest);
    }

    .intro {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      min-width: 0;
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--space-3);
      margin: 0;
    }

    .tile {
      padding: var(--space-3) var(--space-2) var(--space-3) var(--space-3);
      border: 1px solid var(--color-outline-variant);
      border-radius: var(--radius-md);
      background: var(--color-surface-container);
    }

    .tile dt {
      color: var(--color-on-surface-variant);
      font-size: 12px;
      line-height: 16px;
    }

    .tile dd {
      margin: 0;
      font-family: var(--font-display);
      font-size: clamp(16px, 5vw, 24px);
      font-weight: 600;
      line-height: 32px;
      white-space: nowrap;
    }

    .tile .accent {
      color: var(--color-link);
    }

    @media (min-width: 900px) {
      .profile {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        padding: var(--space-5);
      }

      .stats {
        flex: none;
        grid-template-columns: repeat(3, 7.5rem);
      }
    }

    h1 {
      margin: 0;
      outline: none;
      font-family: var(--font-display);
      font-size: 32px;
      line-height: 40px;
      overflow-wrap: anywhere;
    }

    .meta,
    .cap-note {
      margin: 0;
      color: var(--color-on-surface-variant);
    }

    .profile-wait {
      display: flex;
      flex-direction: column;
      gap: 16px;
      width: 100%;
    }

    .profile-wait .bar {
      display: block;
      width: 40%;
      height: 24px;
      border-radius: var(--radius);
      background: var(--color-surface-container);
    }

    .tile .bar {
      display: block;
      border-radius: var(--radius);
      background: var(--color-surface-high);
    }

    .tile .small {
      width: 50%;
      height: 12px;
      margin-block: 2px;
    }

    .tile .value {
      width: 75%;
      height: 24px;
      margin-block: 4px;
    }

    .profile-wait .wide {
      width: 70%;
    }

    .about {
      margin: 0;
      color: var(--color-on-surface);
      overflow-wrap: anywhere;
      white-space: pre-line;
    }

    .about a {
      color: var(--color-link);
    }

    .more {
      display: none;
    }

    @media (max-width: 899px) {
      .about {
        position: relative;
      }

      /* The button ends the text: after the last word when open, on the last line over the cut when closed. */
      .more {
        display: inline;
        padding: 0;
        border: 0;
        background: none;
        color: var(--color-primary);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }

      .about.long {
        max-height: var(--about-full, 4lh);
        overflow: hidden;
      }

      .about.clamped {
        max-height: 4lh;
      }

      @media (prefers-reduced-motion: no-preference) {
        .about.long {
          transition: max-height 420ms var(--ease-in-out);
        }
      }

      .about.clamped .more {
        position: absolute;
        inset-inline-end: 0;
        inset-block-end: 0;
        padding-inline-start: var(--space-4);
        background: linear-gradient(to right, transparent, var(--color-bg) var(--space-4));
      }

      .more:focus-visible {
        outline: 2px solid var(--color-focus);
        outline-offset: 2px;
      }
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

    .search {
      width: 288px;
    }

    .card {
      align-self: stretch;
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

    #stories-list {
      min-height: var(--list-min-height);
    }

    #stories-list:focus {
      outline: none;
    }

    .state-host {
      --state-min-height: 240px;
      align-self: stretch;
    }

    @media (max-width: 899px) {
      .card {
        border: 0;
        background: transparent;
        overflow: visible;
      }

      .search {
        width: 100%;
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
export class AuthorPage {
  protected readonly store = inject(AuthorStore);
  private readonly transloco = inject(TranslocoService);
  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  protected readonly pageSize = this.store.query().pageSize;
  protected readonly searchMaxLength = SEARCH_MAX_LENGTH;
  protected readonly back = translateSignal('author.back');
  protected readonly notFoundText = translateSignal('author.notFound');
  protected readonly capNote = translateSignal('author.capNote');
  protected readonly empty = translateSignal('author.empty');
  protected readonly errorText = translateSignal('author.error');
  protected readonly retry = translateSignal('error.retry');
  private readonly loadingLabel = translateSignal('author.loading');
  private readonly documentTitle = translateSignal('author.pageTitle', {
    id: computed(() => this.store.id()),
  });
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  protected readonly searchLabel = translateSignal('search.label');
  protected readonly searchPlaceholder = translateSignal('search.placeholder');
  protected readonly searchClear = translateSignal('search.clear');
  protected readonly noMatch = translateSignal('empty.search', {
    search: computed(() => this.store.query().search),
  });

  protected readonly loading = computed(
    () => this.store.status() === 'loading' || this.store.listStatus() === 'loading',
  );
  protected readonly loadingText = computed(() => {
    if (this.loading()) {
      return this.loadingLabel();
    }
    return '';
  });
  protected readonly notFound = computed(() => this.store.error()?.kind === 'notFound');
  protected readonly items = computed(() => this.store.result()?.items ?? []);
  protected readonly total = computed(() => this.store.result()?.total ?? 0);
  protected readonly pageCount = computed(() => this.store.result()?.pageCount ?? 0);
  protected readonly firstRank = computed(() => {
    const result = this.store.result();
    if (result === undefined) {
      return 1;
    }
    return (result.page - 1) * result.pageSize + 1;
  });
  protected readonly aboutParts = computed<TextPart[]>(() =>
    linkify(this.store.profile()?.about ?? ''),
  );
  /** True when the about text is long enough to hide part of it on a phone. */
  protected readonly longAbout = computed(
    () => (this.store.profile()?.about?.length ?? 0) > LONG_ABOUT,
  );
  protected readonly aboutOpen = linkedSignal<string, boolean>({
    source: this.store.id,
    computation: () => false,
  });
  private readonly aboutText = viewChild<ElementRef<HTMLElement>>('about');
  /** The full height of the about text in px. The text eases to this height when it opens. */
  protected readonly aboutFull = signal(0);

  protected toggleAbout(): void {
    const text = this.aboutText();
    if (text !== undefined) {
      this.aboutFull.set(text.nativeElement.scrollHeight);
    }
    this.aboutOpen.set(!this.aboutOpen());
  }

  private readonly readMore = translateSignal('author.readMore');
  private readonly readLess = translateSignal('author.readLess');
  protected readonly moreLabel = computed(() => {
    if (this.aboutOpen()) {
      return this.readLess();
    }
    return this.readMore();
  });
  protected readonly karmaLabel = translateSignal('author.statKarma');
  protected readonly postsLabel = translateSignal('author.statPosts');
  protected readonly ageLabel = translateSignal('author.statAge');
  protected readonly karma = computed(() => this.number(this.store.profile()?.karma ?? 0));
  protected readonly posts = computed(() => this.number(this.store.profile()?.submittedCount ?? 0));
  protected readonly age = computed(() => this.accountAge(this.store.profile()?.created));
  protected readonly joined = translateSignal('author.joined', {
    date: computed(() => this.joinedDate(this.store.profile()?.created)),
  });
  protected readonly stale = translateSignal('author.stale', {
    time: computed(() => this.relative(this.store.profile()?.updatedAt)),
  });
  protected readonly caption = translateSignal('table.caption', {
    from: this.firstRank,
    to: computed(() => this.firstRank() + this.items().length - 1),
    total: this.total,
  });
  protected readonly pagerSummary = translateSignal('paging.summary', {
    page: computed(() => this.store.query().page),
    pageCount: this.pageCount,
    total: this.total,
  });

  constructor() {
    const stories = inject(StoriesStore);
    stories.paused.set(true);
    const title = inject(Title);
    const previousTitle = title.getTitle();
    effect(() => title.setTitle(this.documentTitle()));
    let focused = false;
    effect(() => {
      const heading = this.heading();
      if (focused || heading === undefined || this.store.status() !== 'loaded') {
        return;
      }
      focused = true;
      heading.nativeElement.focus({ preventScroll: true });
    });
    inject(DestroyRef).onDestroy(() => {
      stories.paused.set(false);
      title.setTitle(previousTitle);
    });
  }

  /** Empties the search text. */
  protected clearSearch(): void {
    this.store.setSearch('');
  }

  private number(value: number): string {
    return new Intl.NumberFormat(this.lang()).format(value);
  }

  /** The age of the account in whole years, or in days for an account younger than a year. */
  private accountAge(iso: string | undefined): string {
    if (iso === undefined) {
      return '';
    }
    const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    const years = Math.floor(days / 365);
    if (years >= 1) {
      return new Intl.NumberFormat(this.lang(), {
        style: 'unit',
        unit: 'year',
        unitDisplay: 'short',
      }).format(years);
    }
    return new Intl.NumberFormat(this.lang(), {
      style: 'unit',
      unit: 'day',
      unitDisplay: 'short',
    }).format(days);
  }

  private joinedDate(iso: string | undefined): string {
    if (iso === undefined) {
      return '';
    }
    return new Intl.DateTimeFormat(this.lang(), { month: 'short', year: 'numeric' }).format(
      new Date(iso),
    );
  }

  private relative(iso: string | undefined): string {
    if (iso === undefined) {
      return '';
    }
    return formatRelativeTime(iso, this.lang(), new Date());
  }
}

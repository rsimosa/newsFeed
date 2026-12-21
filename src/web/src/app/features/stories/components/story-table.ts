import {
  ChangeDetectionStrategy,
  Component,
  computed,
  afterNextRender,
  inject,
  Injector,
  input,
  linkedSignal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  phosphorArrowFatUp,
  phosphorCaretUp,
  phosphorChatCircle,
} from '@ng-icons/phosphor-icons/regular';
import { translateSignal, TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { formatRelativeTime } from '../../../shared/format-relative-time';
import { StoryItem } from '../data/stories.models';
import { StoryActions } from './story-actions';
import { PollResultsPanel } from './poll-results';
import { StoryComments } from './story-comments';
import { StoryTitle } from './story-title';

const HN_DOMAIN = 'news.ycombinator.com';
const CLOSE_FALLBACK_MS = 400;

interface StoryRow {
  story: StoryItem;
  rank: string;
  link: string;
  domain: string;
  age: string;
  commentsKey: string;
  detailsId: string;
}

function domainOf(url: string | null): string {
  if (url !== null && URL.canParse(url)) {
    return new URL(url).hostname.replace(/^www\./, '');
  }
  return HN_DOMAIN;
}

/**
 * The stories as a table: rank, title with its domain, points, comments, age, and actions.
 * While busy, a progress bar runs. Below 900px each row is a card.
 */
@Component({
  selector: 'app-story-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatProgressBar,
    MatTableModule,
    NgIcon,
    PollResultsPanel,
    StoryActions,
    StoryComments,
    StoryTitle,
    TranslocoPipe,
  ],
  providers: [provideIcons({ phosphorArrowFatUp, phosphorCaretUp, phosphorChatCircle })],
  template: `
    <div class="wrap">
      @if (busy()) {
        <mat-progress-bar class="progress" mode="indeterminate" aria-hidden="true" />
      }
      <table
        mat-table
        multiTemplateDataRows
        [dataSource]="rows()"
        [trackBy]="trackRow"
        [attr.aria-busy]="busy() || null"
      >
        <caption id="story-table-caption">
          {{
            caption()
          }}
        </caption>

        <ng-container matColumnDef="rank">
          <th mat-header-cell *matHeaderCellDef scope="col" class="c-rank">{{ rankLabel() }}</th>
          <td mat-cell *matCellDef="let row" class="c-rank">{{ row.rank }}</td>
        </ng-container>

        <ng-container matColumnDef="story">
          <th mat-header-cell *matHeaderCellDef scope="col" class="c-story">{{ storyLabel() }}</th>
          <td mat-cell *matCellDef="let row" class="c-story">
            <app-story-title
              [title]="row.story.title"
              [link]="row.link"
              [author]="row.story.author"
              [rank]="row.rank"
              [domain]="row.domain"
              [age]="row.age"
              [trending]="row.story.isTrending"
              [poll]="!!row.story.poll"
              [linkAuthor]="linkAuthor()"
            />
          </td>
        </ng-container>

        <ng-container matColumnDef="points">
          <th mat-header-cell *matHeaderCellDef scope="col" class="c-points num">
            {{ pointsLabel() }}
          </th>
          <td mat-cell *matCellDef="let row" class="c-points num">
            <span class="points"
              ><ng-icon name="phosphorArrowFatUp" aria-hidden="true" /><span
                class="visually-hidden"
                >{{ pointsLabel() }}</span
              >{{ row.story.points }}</span
            >
          </td>
        </ng-container>

        <ng-container matColumnDef="comments">
          <th mat-header-cell *matHeaderCellDef scope="col" class="c-comments num">
            {{ commentsLabel() }}
          </th>
          <td mat-cell *matCellDef="let row" class="c-comments num">
            <a
              class="comments"
              [href]="row.story.discussionUrl"
              [attr.aria-label]="row.commentsKey | transloco: { count: row.story.commentCount }"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ng-icon name="phosphorChatCircle" aria-hidden="true" />
              {{ row.story.commentCount }}
            </a>
          </td>
        </ng-container>

        <ng-container matColumnDef="posted">
          <th mat-header-cell *matHeaderCellDef scope="col" class="c-posted num">
            {{ postedLabel() }}
          </th>
          <td mat-cell *matCellDef="let row" class="c-posted num">{{ row.age }}</td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef scope="col" class="c-actions num">
            {{ actionsLabel() }}
          </th>
          <td mat-cell *matCellDef="let row" class="c-actions num">
            <app-story-actions
              [story]="row.story"
              [detailsId]="row.detailsId"
              [open]="expanded().has(row.story.id)"
              (toggled)="toggle(row.story.id)"
            />
          </td>
        </ng-container>

        <ng-container matColumnDef="details">
          <td mat-cell *matCellDef="let row" [attr.colspan]="columns.length" class="details-cell">
            @if (expanded().has(row.story.id) || closing().has(row.story.id)) {
              <div
                class="reveal"
                [class.closing]="!expanded().has(row.story.id)"
                (transitionend)="finishCloseOnFade(row.story.id, $event)"
              >
                <div class="clip">
                  @if (row.story.poll; as poll) {
                    <app-poll-results [poll]="poll" />
                  }
                  @if (row.story.commentCount > 0) {
                    <app-story-comments
                      [storyId]="row.story.id"
                      [discussionUrl]="row.story.discussionUrl"
                      [commentCount]="row.story.commentCount"
                    />
                  }
                  <button type="button" class="hide" (click)="hide(row.story.id, row.detailsId)">
                    {{ hideLabel() }}
                    <ng-icon name="phosphorCaretUp" aria-hidden="true" />
                  </button>
                </div>
              </div>
            }
          </td>
        </ng-container>

        <tr mat-header-row class="head" *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns" class="row"></tr>
        <tr
          mat-row
          *matRowDef="let row; columns: ['details']"
          class="details"
          [id]="row.detailsId"
          [class.open]="expanded().has(row.story.id) || closing().has(row.story.id)"
        ></tr>
      </table>
    </div>
  `,
  styles: `
    :host {
      display: block;
      --mat-table-background-color: transparent;
      --mat-table-row-item-outline-width: 0;
      --mat-table-row-item-container-height: var(--row-height);
      --mat-table-header-container-height: var(--head-height);
      --mat-table-header-headline-color: var(--color-on-surface-variant);
      --mat-table-header-headline-size: 12px;
      --mat-table-header-headline-weight: 500;
      --mat-table-row-item-label-text-color: var(--color-on-surface);
      --mat-icon-button-state-layer-size: 32px;
      --mat-icon-button-icon-size: 18px;
      --mat-icon-button-icon-color: var(--color-on-surface-variant);
    }

    .wrap {
      position: relative;
      overflow: hidden;
    }

    table {
      --rank-width: 64px;
      width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
    }

    caption {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    th,
    td {
      padding: 0 var(--space-4);
      text-align: start;
      vertical-align: middle;
    }

    .head {
      height: var(--head-height);
      background: var(--color-surface-low);
      border-bottom: 1px solid var(--color-outline-variant);
    }

    th {
      font-size: 12px;
      font-weight: 500;
      color: var(--color-on-surface-variant);
    }

    .num {
      text-align: end;
    }

    .c-rank {
      width: var(--rank-width);
    }

    .c-points,
    .c-comments {
      width: 112px;
    }

    .c-posted {
      width: 96px;
      padding-inline: var(--space-1) var(--space-2);
      white-space: nowrap;
    }

    .c-actions {
      width: 128px;
      padding-inline: var(--space-3);
    }

    .row {
      height: var(--row-height);
      border-bottom: 1px solid var(--color-outline-variant);
      transition: opacity 180ms ease;
    }

    td {
      overflow: hidden;
      font-size: 14px;
    }

    .c-rank,
    .c-posted {
      font-size: 12px;
      color: var(--color-on-surface-variant);
      font-family: var(--font-mono);
      font-variant-numeric: tabular-nums;
    }

    .points,
    .comments {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      font-family: var(--font-mono);
      font-size: 13px;
    }

    .points {
      min-height: 32px;
      color: var(--color-on-surface);
    }

    .comments {
      min-height: 32px;
      color: var(--color-on-surface-variant);
      text-decoration: none;
      transition: color 180ms ease;
    }

    .details {
      border-bottom: 1px solid var(--color-outline-variant);
      scroll-margin-top: var(--space-4);
    }

    .details.open {
      background: var(--color-surface-low);
    }

    .details:not(.open) {
      display: none;
    }

    .details-cell {
      padding-inline: calc(var(--rank-width) + var(--space-4)) var(--space-4);
      overflow: visible;
    }

    .reveal {
      display: grid;
      grid-template-rows: 1fr;
      opacity: 1;
      transition: opacity 160ms ease;
      animation: details-fade 220ms var(--ease-out);
    }

    .reveal.closing {
      opacity: 0;
    }

    .clip {
      display: grid;
      gap: var(--space-4);
      min-height: 0;
      padding-block: var(--space-4);
      overflow: hidden;
    }

    .hide {
      display: none;
    }

    @keyframes details-fade {
      from {
        opacity: 0;
      }
    }

    @media (prefers-reduced-motion: no-preference) {
      .reveal {
        animation: none;
        transition:
          grid-template-rows 320ms var(--ease-out),
          opacity 320ms var(--ease-out);
      }

      .reveal.closing {
        grid-template-rows: 0fr;
        transition-duration: 220ms;
      }

      @starting-style {
        .reveal {
          grid-template-rows: 0fr;
          opacity: 0;
        }
      }
    }

    .progress {
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      --mat-progress-bar-track-height: 3px;
      --mat-progress-bar-active-indicator-height: 3px;
    }

    @media (hover: hover) and (pointer: fine) {
      .row:hover {
        background: color-mix(in srgb, var(--color-primary) 4%, transparent);
      }

      .comments:hover {
        color: var(--color-primary);
      }
    }

    @media (pointer: coarse) {
      .comments {
        width: 44px;
        height: 44px;
      }

      .c-actions {
        width: 164px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .progress {
        opacity: 0.4;
      }
    }

    @media (max-width: 899px) {
      table,
      tr,
      td {
        display: block;
      }

      td {
        padding: 0;
        overflow: visible;
      }

      .details {
        height: auto;
      }

      .details-cell {
        padding-inline: var(--space-4);
      }

      .row {
        margin: var(--space-3) var(--space-3) 0;
        border: 1px solid var(--color-outline-variant);
        border-radius: var(--radius-lg);
        background: var(--color-surface-lowest);
      }

      .row:has(+ .details.open) {
        border-end-start-radius: 0;
        border-end-end-radius: 0;
        border-bottom-color: transparent;
      }

      .details.open {
        overflow: hidden;
        margin-inline: var(--space-3);
        border: 1px solid var(--color-outline-variant);
        border-top: 0;
        border-end-start-radius: var(--radius-lg);
        border-end-end-radius: var(--radius-lg);
      }

      .hide {
        display: inline-flex;
        align-items: center;
        gap: var(--space-1);
        justify-self: end;
        min-height: 44px;
        padding: 0;
        border: 0;
        background: none;
        color: var(--color-primary);
        font: inherit;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }

      .hide:focus-visible {
        outline: 2px solid var(--color-focus);
        outline-offset: 2px;
      }

      .row {
        display: grid;
        grid-template-columns: auto auto 1fr auto auto;
        grid-template-areas:
          'title title title title title'
          'meta meta meta meta meta'
          'points comments . bookmark expand';
        align-items: center;
        gap: var(--space-2);
        height: auto;
        min-height: var(--row-height);
        padding: var(--space-3) var(--space-4);
      }

      .c-rank,
      .c-posted {
        display: none;
      }

      .c-story,
      .c-actions {
        display: contents;
      }

      .c-points {
        grid-area: points;
        justify-self: start;
        width: auto;
      }

      .c-comments {
        grid-area: comments;
        justify-self: start;
        width: auto;
        text-align: start;
      }
    }
  `,
})
export class StoryTable {
  private readonly transloco = inject(TranslocoService);
  private readonly injector = inject(Injector);
  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });
  protected readonly columns = ['rank', 'story', 'points', 'comments', 'posted', 'actions'];

  protected readonly trackRow = (_index: number, row: StoryRow): string => row.story.id;

  /** The stories of the page. */
  readonly stories = input.required<StoryItem[]>();

  /** The rank of the first story of the page. */
  readonly firstRank = input.required<number>();

  /** The caption text, for example "Showing 1-10 of 45 stories". */
  readonly caption = input.required<string>();

  /** False where the author name is plain text, for example on the author page. */
  readonly linkAuthor = input(true);

  /** True while new data loads. */
  readonly busy = input(false);

  protected readonly rankLabel = translateSignal('table.rank');
  protected readonly storyLabel = translateSignal('table.story');
  protected readonly pointsLabel = translateSignal('table.points');
  protected readonly commentsLabel = translateSignal('table.comments');
  protected readonly postedLabel = translateSignal('table.posted');
  protected readonly actionsLabel = translateSignal('table.actions');
  protected readonly hideLabel = translateSignal('comments.hide');

  protected readonly expanded = linkedSignal<StoryItem[], ReadonlySet<string>>({
    source: this.stories,
    computation: () => new Set<string>(),
  });

  protected readonly closing = linkedSignal<StoryItem[], ReadonlySet<string>>({
    source: this.stories,
    computation: () => new Set<string>(),
  });

  private readonly closeTimers = new Map<string, number>();

  protected readonly rows = computed<StoryRow[]>(() => {
    const now = new Date();
    return this.stories().map((story, index) => {
      let commentsKey = 'table.commentCount';
      if (story.commentCount === 1) {
        commentsKey = 'table.commentCountOne';
      }
      return {
        story,
        rank: String(this.firstRank() + index).padStart(2, '0'),
        link: story.url ?? story.discussionUrl,
        domain: domainOf(story.url),
        age: formatRelativeTime(story.time, this.lang(), now),
        commentsKey,
        detailsId: `details-${story.id}`,
      };
    });
  });

  protected toggle(id: string): void {
    const open = new Set(this.expanded());
    const closing = new Set(this.closing());
    window.clearTimeout(this.closeTimers.get(id));
    this.closeTimers.delete(id);
    if (open.delete(id)) {
      closing.add(id);
      this.closeTimers.set(
        id,
        window.setTimeout(() => this.finishClose(id), CLOSE_FALLBACK_MS),
      );
    } else {
      open.add(id);
      closing.delete(id);
      afterNextRender(() => this.scrollToDetails(id), { injector: this.injector });
    }
    this.expanded.set(open);
    this.closing.set(closing);
  }

  /** Closes the details from the button at the end of the card, and puts the focus on the row button. */
  protected hide(id: string, detailsId: string): void {
    this.toggle(id);
    document.querySelector<HTMLElement>(`button[aria-controls="${detailsId}"]`)?.focus();
  }

  /**
   * On a phone, a story opens below the fold. This scrolls the page smoothly, so that the details
   * show without a scroll by hand. It does nothing when the details are already in view, or when
   * the system asks for less motion.
   */
  private scrollToDetails(id: string): void {
    const phone = window.matchMedia('(max-width: 899px)').matches;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const details = document.getElementById(`details-${id}`);
    if (!phone || calm || details === null) {
      return;
    }
    const top = details.getBoundingClientRect().top;
    if (top > 0 && top < window.innerHeight * 0.5) {
      return;
    }
    details.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected finishCloseOnFade(id: string, event: TransitionEvent): void {
    if (event.target === event.currentTarget && event.propertyName === 'opacity') {
      this.finishClose(id);
    }
  }

  private finishClose(id: string): void {
    window.clearTimeout(this.closeTimers.get(id));
    this.closeTimers.delete(id);
    if (this.expanded().has(id) || !this.closing().has(id)) {
      return;
    }
    const closing = new Set(this.closing());
    closing.delete(id);
    this.closing.set(closing);
  }
}

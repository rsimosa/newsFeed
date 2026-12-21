import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorArrowFatUp, phosphorChatCircle } from '@ng-icons/phosphor-icons/regular';
import { translateSignal, TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { formatRelativeTime } from '../../../shared/format-relative-time';
import { StoryItem } from '../data/stories.models';
import { StoryTitle } from './story-title';

const HN_DOMAIN = 'news.ycombinator.com';

interface StoryRow {
  story: StoryItem;
  rank: string;
  link: string;
  domain: string;
  age: string;
  commentsKey: string;
}

function domainOf(url: string | null): string {
  if (url !== null && URL.canParse(url)) {
    return new URL(url).hostname.replace(/^www\./, '');
  }
  return HN_DOMAIN;
}

/**
 * The stories as a table: rank, title with its domain, points, comments, and age.
 * Below 900px each row is a card.
 */
@Component({
  selector: 'app-story-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatTableModule, NgIcon, StoryTitle, TranslocoPipe],
  providers: [provideIcons({ phosphorArrowFatUp, phosphorChatCircle })],
  template: `
    <table mat-table [dataSource]="rows()" [trackBy]="trackRow">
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
            [domain]="row.domain"
            [age]="row.age"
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

      <tr mat-header-row class="head" *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let row; columns: columns" class="row"></tr>
    </table>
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
    }

    table {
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
      width: 64px;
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

    .row {
      height: var(--row-height);
      border-bottom: 1px solid var(--color-outline-variant);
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

      .head {
        display: none;
      }

      .row {
        display: grid;
        grid-template-columns: auto auto 1fr;
        grid-template-areas:
          'title title title'
          'meta meta meta'
          'points comments .';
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

      .c-story {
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
  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });
  protected readonly columns = ['rank', 'story', 'points', 'comments', 'posted'];

  protected readonly trackRow = (_index: number, row: StoryRow): string => row.story.id;

  /** The stories of the page. */
  readonly stories = input.required<StoryItem[]>();

  /** The rank of the first story of the page. */
  readonly firstRank = input.required<number>();

  /** The caption text, for example "Showing 1-10 of 45 stories". */
  readonly caption = input.required<string>();

  protected readonly rankLabel = translateSignal('table.rank');
  protected readonly storyLabel = translateSignal('table.story');
  protected readonly pointsLabel = translateSignal('table.points');
  protected readonly commentsLabel = translateSignal('table.comments');
  protected readonly postedLabel = translateSignal('table.posted');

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
      };
    });
  });
}

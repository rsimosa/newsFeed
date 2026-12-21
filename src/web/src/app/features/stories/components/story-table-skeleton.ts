import { ChangeDetectionStrategy, Component } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { PAGE_SIZE } from '../data/stories.models';

/** A placeholder that looks like the story table. It shows while the first page loads. */
@Component({
  selector: 'app-story-table-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', '[attr.aria-label]': 'label()' },
  template: `
    <div class="head" aria-hidden="true"></div>
    @for (row of rows; track row) {
      <div class="row" aria-hidden="true">
        <span class="bar rank"></span>
        <span class="title-cell">
          <span class="bar title"></span>
          <span class="bar domain"></span>
        </span>
        <span class="bar author"></span>
        <span class="bar age"></span>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .head {
      box-sizing: border-box;
      height: var(--head-height);
      background: var(--color-surface-low);
      border-bottom: 1px solid var(--color-outline-variant);
    }

    .row {
      display: flex;
      align-items: center;
      gap: var(--space-4);
      box-sizing: border-box;
      height: var(--row-height);
      padding: var(--space-2) var(--space-4);
      border-bottom: 1px solid var(--color-outline-variant);
    }

    .bar {
      position: relative;
      display: block;
      height: 12px;
      overflow: hidden;
      border-radius: var(--radius);
      background: var(--color-surface-container);
    }

    .bar::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        90deg,
        transparent,
        color-mix(in srgb, var(--color-surface-low) 70%, transparent),
        transparent
      );
      transform: translateX(-100%);
      animation: shimmer 1.6s linear infinite;
    }

    @keyframes shimmer {
      to {
        transform: translateX(100%);
      }
    }

    .rank {
      width: 24px;
    }

    .title-cell {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--space-2);
    }

    .title {
      width: 70%;
    }

    .domain {
      width: 30%;
      height: 10px;
    }

    .author {
      width: 80px;
    }

    .age {
      width: 56px;
    }

    @media (prefers-reduced-motion: reduce) {
      .bar::after {
        animation: none;
      }
    }

    @media (max-width: 899px) {
      .head {
        display: none;
      }

      .row {
        flex-wrap: wrap;
        align-content: center;
        gap: var(--space-2) var(--space-3);
        padding: var(--space-3) var(--space-4);
      }

      .rank {
        display: none;
      }

      .title-cell {
        flex: 1 0 100%;
      }
    }
  `,
})
export class StoryTableSkeleton {
  protected readonly label = translateSignal('list.loading');
  protected readonly rows = Array.from({ length: PAGE_SIZE }, (_, index) => index);
}

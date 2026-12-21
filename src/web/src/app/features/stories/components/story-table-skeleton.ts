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
        <span class="meta">
          <span class="bar author"></span>
          <span class="bar age"></span>
        </span>
        <span class="bar votes"></span>
        <span class="divider"></span>
        <span class="actions">
          <span class="bar action"></span>
          <span class="bar icon"></span>
          <span class="bar icon"></span>
        </span>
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

    .meta {
      display: contents;
    }

    .votes,
    .divider,
    .actions {
      display: none;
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

    /* On a phone each row is a card: the domain, the title and the author, a line, and the actions. */
    @media (max-width: 899px) {
      .head,
      .rank {
        display: none;
      }

      .row {
        display: grid;
        grid-template-columns: 1fr auto;
        grid-template-areas:
          'domain votes'
          'title votes'
          'meta meta'
          'line line'
          'actions actions';
        align-items: center;
        gap: var(--space-2) var(--space-3);
        height: auto;
        min-height: var(--row-height);
        margin: var(--space-3) 0 0;
        padding: var(--space-3) var(--space-4) 0;
        border: 1px solid var(--color-outline-variant);
        border-radius: var(--radius-lg);
        background: var(--color-surface-lowest);
      }

      .title-cell {
        display: contents;
      }

      .domain {
        grid-area: domain;
        width: 40%;
      }

      .title {
        grid-area: title;
        width: 85%;
        height: 16px;
      }

      .meta {
        display: flex;
        grid-area: meta;
        gap: var(--space-3);
      }

      .votes {
        display: block;
        grid-area: votes;
        align-self: start;
        width: 36px;
      }

      .divider {
        display: block;
        grid-area: line;
        margin-inline: calc(var(--space-4) * -1);
        border-top: 1px solid var(--color-outline-variant);
      }

      .actions {
        display: flex;
        grid-area: actions;
        align-items: center;
        gap: var(--space-4);
        height: 32px;
      }

      .action {
        width: 96px;
        margin-inline-end: auto;
      }

      .icon {
        width: 20px;
      }
    }
  `,
})
export class StoryTableSkeleton {
  protected readonly label = translateSignal('list.loading');
  protected readonly rows = Array.from({ length: PAGE_SIZE }, (_, index) => index);
}

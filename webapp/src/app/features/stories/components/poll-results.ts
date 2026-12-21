import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';
import { pollShares } from '../data/poll-shares';
import { PollResults } from '../data/stories.models';

interface PollRow {
  id: string;
  text: string;
  votes: number;
  percent: number;
  key: string;
}

/**
 * The results of a poll: each option with its votes, its percent, and a bar. The bar only repeats
 * the number, so a screen reader skips it. Option text shows as plain text.
 */
@Component({
  selector: 'app-poll-results',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length === 0) {
      <p class="note">{{ emptyLabel() }}</p>
    } @else {
      <div class="head">
        <span class="title">{{ label() }}</span>
        <span class="total">{{ totalKey() | transloco: { count: totalVotes() } }}</span>
      </div>
      <ol class="options" [attr.aria-label]="label()">
        @for (row of rows(); track row.id) {
          <li class="option">
            <span class="text">{{ row.text }}</span>
            <span class="votes" aria-hidden="true">{{
              'poll.share' | transloco: { count: row.votes, percent: row.percent }
            }}</span>
            <span class="visually-hidden">{{
              row.key | transloco: { count: row.votes, percent: row.percent }
            }}</span>
            <span class="track" aria-hidden="true">
              <span class="fill" [style.width.%]="row.percent"></span>
            </span>
          </li>
        }
      </ol>
      @if (poll().optionCount > rows().length) {
        <p class="note">{{ 'poll.partial' | transloco: partialParams() }}</p>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-outline-variant);
      border-radius: var(--radius-lg);
      background: var(--color-surface-lowest);
    }

    .head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-3);
      margin-bottom: var(--space-3);
      font-size: 12px;
    }

    .title {
      color: var(--color-primary);
      font-weight: 700;
    }

    .total {
      color: var(--color-on-surface-variant);
      font-family: var(--font-mono);
    }

    .options {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0 0 var(--space-1);
      list-style: none;
    }

    .option {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: var(--space-1) var(--space-2);
      align-items: baseline;
    }

    .text {
      min-width: 0;
      color: var(--color-on-surface);
      font-size: 14px;
      line-height: 20px;
      overflow-wrap: anywhere;
    }

    .votes {
      color: var(--color-primary);
      font-family: var(--font-mono);
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }

    .track {
      grid-column: 1 / -1;
      height: 0.625rem;
      overflow: hidden;
      border-radius: 999px;
      background: color-mix(in srgb, var(--color-primary) 14%, var(--color-surface-high));
    }

    .fill {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: var(--color-primary);
      transform-origin: left center;
    }

    @media (prefers-reduced-motion: no-preference) {
      .fill {
        animation: grow 240ms var(--ease-out);
      }
    }

    @keyframes grow {
      from {
        transform: scaleX(0);
      }
    }

    .note {
      margin: 0;
      color: var(--color-on-surface-variant);
      font-size: 14px;
    }

    .options + .note {
      margin-top: var(--space-3);
    }
  `,
})
export class PollResultsPanel {
  /** The options of the poll and the number of options that the poll has. */
  readonly poll = input.required<PollResults>();

  protected readonly label = translateSignal('poll.label');
  protected readonly emptyLabel = translateSignal('poll.empty');

  protected readonly rows = computed<PollRow[]>(() => {
    const options = this.poll().options;
    const shares = pollShares(options);
    return options.map((option, index) => {
      let key = 'poll.votes';
      if (option.votes === 1) {
        key = 'poll.votesOne';
      }
      return { id: option.id, text: option.text, votes: option.votes, percent: shares[index], key };
    });
  });

  protected readonly totalVotes = computed(() =>
    this.poll().options.reduce((sum, option) => sum + option.votes, 0),
  );

  protected readonly totalKey = computed(() => {
    if (this.totalVotes() === 1) {
      return 'poll.totalOne';
    }
    return 'poll.total';
  });

  protected readonly partialParams = computed(() => ({
    shown: this.poll().options.length,
    count: this.poll().optionCount,
  }));
}

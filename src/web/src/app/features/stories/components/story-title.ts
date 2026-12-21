import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';

/**
 * The story cell: the title link, the domain, the author, and the age.
 * Below 900px the parts take the grid areas of the card that the table defines.
 */
@Component({
  selector: 'app-story-title',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="title-line">
      <span class="rank-inline">{{ rank() }}</span>
      <a
        class="title"
        [href]="link()"
        [attr.title]="title()"
        target="_blank"
        rel="noopener noreferrer"
        >{{ title() }}<span class="visually-hidden">{{ openLink() }}</span></a
      >
    </div>
    <div class="meta by-line">
      <a
        class="domain"
        [href]="link()"
        target="_blank"
        rel="noopener noreferrer"
        tabindex="-1"
        aria-hidden="true"
        >{{ domain() }}</a><span>{{ by() }}</span>
    </div>
    <div class="meta age-line">
      <span>{{ by() }}</span><span>{{ age() }}</span>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .age-line,
    .rank-inline {
      display: none;
    }

    .title-line {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-width: 0;
    }

    .title {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      min-width: 0;
      overflow: hidden;
      font-size: 15px;
      line-height: 22px;
      font-weight: 500;
      color: var(--color-on-surface);
      text-decoration: none;
      transition: color 180ms ease;
    }

    .meta {
      overflow: hidden;
      margin-top: 2px;
      color: var(--color-on-surface-variant);
      font-size: 12px;
      line-height: 16px;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    .by-line {
      display: flex;
      gap: var(--space-2);
    }

    .domain {
      color: inherit;
      font-family: var(--font-mono);
      text-decoration: none;
    }

    @media (hover: hover) and (pointer: fine) {
      .domain:hover {
        color: var(--color-primary);
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    }

    @media (hover: hover) and (pointer: fine) {
      .title:hover {
        color: var(--color-primary);
      }
    }

    @media (max-width: 899px) {
      :host {
        display: contents;
      }

      .title-line {
        grid-area: title;
        align-items: flex-start;
      }

      .by-line {
        display: none;
      }

      .rank-inline {
        display: block;
        flex: none;
        color: var(--color-on-surface-variant);
        font-family: var(--font-mono);
        font-size: 12px;
        line-height: 22px;
        font-variant-numeric: tabular-nums;
      }

      .title {
        -webkit-line-clamp: 3;
      }

      .age-line {
        display: flex;
        gap: var(--space-2);
        grid-area: meta;
        margin: 0;
      }
    }
  `,
})
export class StoryTitle {
  readonly title = input.required<string>();
  readonly link = input.required<string>();
  readonly author = input.required<string>();
  readonly rank = input.required<string>();
  readonly domain = input.required<string>();
  readonly age = input.required<string>();

  protected readonly openLink = translateSignal('table.openLink');
  protected readonly by = translateSignal('table.by', { author: this.author });
}

import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorArrowSquareOut, phosphorFire } from '@ng-icons/phosphor-icons/regular';
import { RouterLink } from '@angular/router';
import { translateSignal } from '@jsverse/transloco';

/**
 * The story cell: the title link, the poll tag, the hot flame, the domain, the author, and the age.
 * Below 900px the parts take the grid areas of the card that the table defines.
 */
@Component({
  selector: 'app-story-title',
  imports: [NgIcon, NgTemplateOutlet, RouterLink],
  providers: [provideIcons({ phosphorFire, phosphorArrowSquareOut })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #flame>
      <span class="hot" role="img" [attr.aria-label]="hotLabel()">
        <ng-icon name="phosphorFire" aria-hidden="true" />
      </span>
    </ng-template>
    <ng-template #inlineFlame>
      @if (trending()) {
        <span class="hot hot-inline" role="img" [attr.aria-label]="hotLabel()"
          ><ng-icon name="phosphorFire" aria-hidden="true"
        /></span>
      }
    </ng-template>
    <ng-template #byAuthor>
      @if (linkAuthor() && author() !== '') {
        {{ by() }}
        <a class="author" [routerLink]="['/authors', author()]" [attr.aria-label]="authorLabel()"
          >&#64;{{ author() }}</a
        >
      } @else {
        {{ by() }} &#64;{{ author() }}
      }
    </ng-template>
    <div class="title-line">
      <span class="rank-inline">{{ rank() }}</span>
      <a
        class="title"
        [href]="link()"
        [attr.title]="title()"
        target="_blank"
        rel="noopener noreferrer"
        >{{ title()
        }}<ng-icon class="external" name="phosphorArrowSquareOut" aria-hidden="true" /><ng-container
          [ngTemplateOutlet]="inlineFlame"
        /><span class="visually-hidden">{{ openLink() }}</span></a
      >
      @if (poll()) {
        <span class="tag">{{ pollLabel() }}</span>
      }
      @if (trending()) {
        <ng-container [ngTemplateOutlet]="flame" />
      }
    </div>
    <div class="meta by-line">
      <a
        class="domain"
        [href]="link()"
        target="_blank"
        rel="noopener noreferrer"
        tabindex="-1"
        aria-hidden="true"
        >{{ domain() }}</a><span><ng-container [ngTemplateOutlet]="byAuthor" /></span>
    </div>
    <div class="meta age-line">
      <span><ng-container [ngTemplateOutlet]="byAuthor" /></span><span>{{ age() }}</span>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .age-line,
    .rank-inline,
    .external {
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

    .title .hot-inline {
      display: none;
    }

    .tag {
      flex: none;
      padding: 0 var(--space-2);
      border-radius: var(--radius);
      background: var(--color-surface-high);
      color: var(--color-on-surface-variant);
      font-size: 12px;
      line-height: 20px;
    }

    .hot {
      display: inline-flex;
      flex: none;
      align-items: center;
      color: var(--color-secondary);
      font-size: 18px;
      line-height: 1;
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

    .author {
      color: inherit;
      text-decoration: none;
    }

    .author:focus-visible {
      outline: 2px solid var(--color-focus);
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      .author:hover {
        color: var(--color-primary);
        text-decoration: underline;
        text-underline-offset: 2px;
      }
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

      .title-line > .hot {
        display: none;
      }

      .title .hot-inline {
        display: inline-flex;
        margin-inline-start: var(--space-1);
        vertical-align: middle;
        translate: 0 -1px;
      }

      .external {
        display: inline-flex;
        margin-inline-start: var(--space-1);
        vertical-align: middle;
        translate: 0 -1px;
        color: var(--color-on-surface-variant);
        font-size: 14px;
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
        align-items: center;
        gap: var(--space-2);
        grid-area: meta;
        margin: 0;
        overflow: visible;
      }

      .age-line .author {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        margin-block: -14px;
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
  readonly trending = input.required<boolean>();

  /** True for a poll: shows the tag "Poll". */
  readonly poll = input(false);

  /** False where the author name is plain text, for example on the author page. */
  readonly linkAuthor = input(true);

  protected readonly openLink = translateSignal('table.openLink');
  protected readonly hotLabel = translateSignal('table.hot');
  protected readonly pollLabel = translateSignal('table.poll');
  protected readonly by = translateSignal('table.by');
  protected readonly authorLabel = translateSignal('table.authorLink', { author: this.author });
}

import { MatButton } from '@angular/material/button';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorArrowRight, phosphorChats } from '@ng-icons/phosphor-icons/regular';
import { RouterLink } from '@angular/router';
import { translateSignal, TranslocoService } from '@jsverse/transloco';
import { formatRelativeTime } from '../../../shared/format-relative-time';
import { linkify } from '../../../shared/linkify';
import { StoriesApiClient } from '../data/stories-api-client';

/**
 * The first comments of one story: three skeleton lines while they load, the comments, a short
 * text when there are none, or an error text with a Retry button. The link to the full
 * discussion is disabled while the comments load.
 */
@Component({
  selector: 'app-story-comments',
  imports: [MatButton, NgIcon, RouterLink],
  providers: [provideIcons({ phosphorArrowRight, phosphorChats })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="comments" [attr.aria-busy]="state() === 'loading' || null">
      <p class="heading">{{ heading() }}</p>
      <div class="body">
        @switch (state()) {
          @case ('loading') {
            <div class="skeleton" role="status" animate.leave="skeleton-out">
              <span class="visually-hidden">{{ loadingLabel() }}</span>
              <span class="bar" aria-hidden="true"></span>
              <span class="bar" aria-hidden="true"></span>
              <span class="bar" aria-hidden="true"></span>
            </div>
          }
          @case ('error') {
            <div class="message" role="status">
              <p>{{ errorLabel() }}</p>
              <button matButton="outlined" type="button" (click)="retry()">
                {{ retryLabel() }}
              </button>
            </div>
          }
          @case ('empty') {
            <p class="message" role="status">{{ emptyLabel() }}</p>
          }
          @case ('loaded') {
            <ul class="list">
              @for (comment of comments(); track comment.id) {
                <li class="item">
                  @if (comment.author !== '') {
                    <span class="byline"
                      ><a
                        class="author"
                        [routerLink]="['/authors', comment.author]"
                        [attr.aria-label]="comment.label"
                        >&#64;{{ comment.author }}</a
                      >{{ comment.suffix }}</span
                    >
                  } @else {
                    <span class="byline">&#64;{{ comment.suffix }}</span>
                  }
                  <p class="text">
                    @for (part of comment.parts; track $index) {
                      @if (part.href !== null) {
                        <a
                          class="link"
                          [href]="part.href"
                          target="_blank"
                          rel="noopener noreferrer nofollow ugc"
                          >{{ part.text }}</a
                        >
                      } @else {
                        {{ part.text }}
                      }
                    }
                  </p>
                </li>
              }
            </ul>
          }
        }
      </div>
      <div class="foot">
        <a
          matButton="filled"
          class="all"
          [href]="discussionUrl()"
          [disabled]="state() === 'loading'"
          target="_blank"
          rel="noopener noreferrer"
          ><span class="content"
            ><ng-icon name="phosphorChats" aria-hidden="true" />{{ readAll()
            }}<ng-icon name="phosphorArrowRight" aria-hidden="true" /></span
        ></a>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .comments {
      position: relative;
      display: grid;
      grid-template-areas:
        'heading'
        'body'
        'foot';
      gap: var(--space-3);
    }

    .heading {
      grid-area: heading;
      white-space: nowrap;
      margin: 0;
      color: var(--color-primary);
      font-size: 12px;
      font-weight: 700;
    }

    .body {
      grid-area: body;
      position: relative;
      display: grid;
    }

    .foot {
      grid-area: foot;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }

    .list,
    .message {
      animation: content-in 180ms var(--ease-out);
    }

    .list {
      display: grid;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .item {
      padding-block: var(--space-2);
      border-top: 1px solid var(--color-outline-variant);
    }

    .item:first-child {
      padding-top: 0;
      border-top: 0;
    }

    .byline {
      color: var(--color-on-surface-variant);
      font-family: var(--font-mono);
      font-size: 12px;
    }

    .author {
      color: inherit;
      text-decoration: none;
    }

    .author:hover {
      color: var(--color-primary);
      text-decoration: underline;
    }

    .author:focus-visible {
      outline: 2px solid var(--color-focus);
      outline-offset: 2px;
    }

    @media (max-width: 899px) {
      .author {
        display: inline-flex;
        align-items: center;
        min-height: 44px;
        margin-block: -14px;
      }
    }

    .text {
      margin: var(--space-1) 0 0;
      color: var(--color-on-surface);
      font-size: 14px;
      line-height: 20px;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }

    .message {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
      margin: 0;
      color: var(--color-on-surface-variant);
      font-size: 14px;
    }

    .message p {
      margin: 0;
    }

    .skeleton {
      display: grid;
      gap: var(--space-2);
    }

    .bar {
      display: block;
      height: 12px;
      border-radius: var(--radius);
      background: var(--color-surface-container);
    }

    .bar:nth-child(3) {
      width: 70%;
    }

    @keyframes content-in {
      from {
        opacity: 0;
      }
    }

    .skeleton-out {
      position: absolute;
      inset-inline: 0;
      animation: content-out 150ms ease forwards;
    }

    @keyframes content-out {
      to {
        opacity: 0;
      }
    }

    @media (prefers-reduced-motion: no-preference) {
      .bar {
        animation: pulse 1.2s ease-in-out infinite;
      }
    }

    @keyframes pulse {
      50% {
        opacity: 0.5;
      }
    }

    .all {
      white-space: nowrap;
    }

    .content {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
    }

    .content ng-icon {
      display: inline-flex;
      font-size: 18px;
    }

    @media (max-width: 899px) {
      .comments {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-3);
      }

      .heading {
        order: 1;
      }

      .foot {
        display: contents;
      }

      .all {
        order: 2;
        flex: none;
        max-width: 100%;
        margin-inline-start: auto;
        --mat-button-filled-horizontal-padding: 12px;
      }

      .content {
        gap: var(--space-1);
      }

      .body {
        order: 3;
        flex: 0 0 100%;
      }
    }

    .link {
      color: var(--color-primary);
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    .link:focus-visible {
      outline: 2px solid var(--color-focus);
      outline-offset: 2px;
    }
  `,
})
export class StoryComments {
  private readonly api = inject(StoriesApiClient);
  private readonly transloco = inject(TranslocoService);
  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });
  private readonly resource = rxResource({
    params: () => this.storyId(),
    stream: ({ params }) => this.api.comments(params),
  });

  /** The id of the story, for example "123". */
  readonly storyId = input.required<string>();

  /** The link to the full discussion. */
  readonly discussionUrl = input.required<string>();

  /** The number of comments of the story. */
  readonly commentCount = input(0);

  protected readonly titleLabel = translateSignal('comments.title');
  protected readonly loadingLabel = translateSignal('comments.loading');
  protected readonly errorLabel = translateSignal('comments.error');
  protected readonly retryLabel = translateSignal('comments.retry');
  protected readonly emptyLabel = translateSignal('comments.empty');
  protected readonly readAll = translateSignal('comments.readAll');
  protected readonly state = computed<'loading' | 'error' | 'empty' | 'loaded'>(() => {
    if (this.resource.isLoading()) {
      return 'loading';
    }
    if (this.resource.error() !== undefined || !this.resource.hasValue()) {
      return 'error';
    }
    if (this.resource.value().items.length === 0) {
      return 'empty';
    }
    return 'loaded';
  });

  protected readonly heading = computed(() => {
    const shown = this.shown();
    if (this.state() === 'loading' || shown === 0) {
      return this.titleLabel();
    }
    if (this.commentCount() > shown) {
      return this.transloco.translate('comments.top', { shown, total: this.commentCount() });
    }
    return this.transloco.translate('comments.topAll', { count: shown });
  });

  private readonly shown = computed(() => {
    if (!this.resource.hasValue()) {
      return 0;
    }
    return this.resource.value().items.length;
  });

  protected readonly comments = computed(() => {
    if (!this.resource.hasValue()) {
      return [];
    }
    const now = new Date();
    return this.resource.value().items.map((comment) => ({
      id: comment.id,
      parts: linkify(comment.text),
      author: comment.author,
      label: this.transloco.translate('table.authorLink', { author: comment.author }),
      suffix: ` · ${formatRelativeTime(comment.time, this.lang(), now)}`,
    }));
  });

  protected retry(): void {
    this.resource.reload();
  }
}

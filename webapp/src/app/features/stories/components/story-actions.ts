import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  phosphorArrowSquareOut,
  phosphorBookmarkSimple,
  phosphorCaretDown,
} from '@ng-icons/phosphor-icons/regular';
import { phosphorBookmarkSimpleFill } from '@ng-icons/phosphor-icons/fill';
import { translateSignal } from '@jsverse/transloco';
import { SavedStore } from '../data/saved.store';
import { StoryItem } from '../data/stories.models';
import { Toast } from '../../../shared/toast/toast';

/**
 * The buttons of a story row: save or unsave the story, and show or hide the comments or, for a
 * poll, the results.
 * Below 900px the buttons take the grid areas of the card that the table defines.
 */
@Component({
  selector: 'app-story-actions',
  imports: [MatIconButton, NgIcon],
  providers: [
    provideIcons({
      phosphorArrowSquareOut,
      phosphorBookmarkSimple,
      phosphorBookmarkSimpleFill,
      phosphorCaretDown,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let isSaved = savedStore.isSaved(story().id);
    <button
      matIconButton
      type="button"
      class="bookmark"
      [class.saved]="isSaved"
      [attr.aria-pressed]="isSaved"
      [attr.aria-label]="isSaved ? unsaveLabel() : saveLabel()"
      (click)="toggleSaved()"
    >
      <ng-icon
        [name]="isSaved ? 'phosphorBookmarkSimpleFill' : 'phosphorBookmarkSimple'"
        aria-hidden="true"
      />
    </button>
    <a
      matIconButton
      class="open-link"
      [href]="link()"
      target="_blank"
      rel="noopener noreferrer"
      [attr.aria-label]="openLabel()"
    >
      <ng-icon name="phosphorArrowSquareOut" aria-hidden="true" />
    </a>
    <button
      matIconButton
      type="button"
      [disabled]="story().commentCount === 0 && !hasPoll()"
      class="expand"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="detailsId()"
      [attr.aria-label]="expandLabel()"
      (click)="toggled.emit()"
    >
      <span class="expand-text" aria-hidden="true">{{ toggleText() }}</span>
      <ng-icon name="phosphorCaretDown" aria-hidden="true" />
    </button>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 2px;
    }

    .expand ng-icon {
      display: inline-flex;
    }

    .expand-text,
    .open-link {
      display: none;
    }

    .expand[aria-expanded='true'] ng-icon {
      transform: rotate(180deg);
    }

    .bookmark.saved {
      --mat-icon-button-icon-color: var(--color-primary);
    }

    @media (prefers-reduced-motion: no-preference) {
      .expand ng-icon {
        transition: transform 200ms var(--ease-out);
      }

      .bookmark.saved ng-icon {
        animation: pop 220ms var(--ease-out);
      }
    }

    @keyframes pop {
      from {
        transform: scale(0.7);
      }
    }

    @media (pointer: coarse) {
      .expand,
      .bookmark {
        --mat-icon-button-state-layer-size: 44px;
      }
    }

    @media (max-width: 899px) {
      :host {
        display: contents;
      }

      .bookmark {
        grid-area: bookmark;
        margin-block: -6px;
      }

      .open-link {
        display: inline-flex;
        grid-area: link;
        margin-block: -6px;
      }

      .expand {
        grid-area: expand;
        justify-self: start;
        margin-block: -6px;
      }

      /* On a phone the button shows its label, so the reader sees that it opens the comments. */
      .expand-text {
        display: inline;
        font-size: 14px;
        font-weight: 600;
        color: var(--color-primary);
      }

      .expand {
        display: inline-flex;
        align-items: center;
        gap: var(--space-1);
        width: auto;
        padding-inline: 0 var(--space-2);
        --mat-icon-button-icon-color: var(--color-primary);
      }
    }
  `,
})
export class StoryActions {
  protected readonly savedStore = inject(SavedStore);
  private readonly toast = inject(Toast);

  readonly story = input.required<StoryItem>();
  readonly detailsId = input.required<string>();

  /** The address of the story, for the open-link button on a phone. */
  readonly link = input.required<string>();
  readonly open = input.required<boolean>();

  readonly toggled = output();

  protected readonly openLabel = translateSignal('table.openLink');
  protected readonly hideText = translateSignal('comments.hide');
  protected readonly pollToggle = translateSignal('table.pollToggle');
  protected readonly commentsToggle = translateSignal('table.commentsToggle', {
    count: computed(() => this.story().commentCount),
  });
  protected readonly saveLabel = translateSignal('table.save');
  protected readonly unsaveLabel = translateSignal('table.unsave');
  protected readonly showCommentsLabel = translateSignal('table.showComments');
  protected readonly hideCommentsLabel = translateSignal('table.hideComments');
  protected readonly showPollLabel = translateSignal('table.showPoll');
  protected readonly hidePollLabel = translateSignal('table.hidePoll');

  /** A truthy test: a page that the browser cached before polls existed has no poll field. */
  protected readonly hasPoll = computed(() => !!this.story().poll);

  protected readonly toggleText = computed(() => {
    if (this.open()) {
      return this.hideText();
    }
    if (this.hasPoll() && this.story().commentCount === 0) {
      return this.pollToggle();
    }
    return this.commentsToggle();
  });

  protected readonly expandLabel = computed(() => {
    if (this.hasPoll()) {
      if (this.open()) {
        return this.hidePollLabel();
      }
      return this.showPollLabel();
    }
    if (this.open()) {
      return this.hideCommentsLabel();
    }
    return this.showCommentsLabel();
  });

  /** Saves or removes the story and tells the reader with a toast. */
  protected toggleSaved(): void {
    const saved = this.savedStore.toggle(this.story());
    if (saved) {
      this.toast.show('toast.saved', 'success');
    } else {
      this.toast.show('toast.removed');
    }
  }
}

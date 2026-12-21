import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorBookmarkSimple, phosphorCaretDown } from '@ng-icons/phosphor-icons/regular';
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
    provideIcons({ phosphorBookmarkSimple, phosphorBookmarkSimpleFill, phosphorCaretDown }),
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
      }

      .expand {
        grid-area: expand;
      }
    }
  `,
})
export class StoryActions {
  protected readonly savedStore = inject(SavedStore);
  private readonly toast = inject(Toast);

  readonly story = input.required<StoryItem>();
  readonly detailsId = input.required<string>();
  readonly open = input.required<boolean>();

  readonly toggled = output();

  protected readonly saveLabel = translateSignal('table.save');
  protected readonly unsaveLabel = translateSignal('table.unsave');
  protected readonly showCommentsLabel = translateSignal('table.showComments');
  protected readonly hideCommentsLabel = translateSignal('table.hideComments');
  protected readonly showPollLabel = translateSignal('table.showPoll');
  protected readonly hidePollLabel = translateSignal('table.hidePoll');

  /** A truthy test: a page that the browser cached before polls existed has no poll field. */
  protected readonly hasPoll = computed(() => !!this.story().poll);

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

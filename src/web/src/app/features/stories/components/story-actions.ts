import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorCaretDown } from '@ng-icons/phosphor-icons/regular';
import { translateSignal } from '@jsverse/transloco';
import { StoryItem } from '../data/stories.models';

/**
 * The comments arrow of a story row: it shows or hides the comments.
 * Below 900px the arrow takes the grid area of the card that the table defines.
 */
@Component({
  selector: 'app-story-actions',
  imports: [MatIconButton, NgIcon],
  providers: [provideIcons({ phosphorCaretDown })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      matIconButton
      type="button"
      [disabled]="story().commentCount === 0"
      class="expand"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="detailsId()"
      [attr.aria-label]="open() ? hideCommentsLabel() : showCommentsLabel()"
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

    @media (prefers-reduced-motion: no-preference) {
      .expand ng-icon {
        transition: transform 200ms var(--ease-out);
      }
    }

    @media (pointer: coarse) {
      .expand {
        --mat-icon-button-state-layer-size: 44px;
      }
    }

    @media (max-width: 899px) {
      :host {
        display: contents;
      }

      .expand {
        grid-area: expand;
      }
    }
  `,
})
export class StoryActions {
  readonly story = input.required<StoryItem>();
  readonly detailsId = input.required<string>();
  readonly open = input.required<boolean>();

  readonly toggled = output();

  protected readonly showCommentsLabel = translateSignal('table.showComments');
  protected readonly hideCommentsLabel = translateSignal('table.hideComments');
}

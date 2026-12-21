import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { translateSignal } from '@jsverse/transloco';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorMagnifyingGlassMinus } from '@ng-icons/phosphor-icons/regular';
import { SavedStore } from '../data/saved.store';
import { StoriesStore } from '../data/stories.store';

/**
 * Tells the reader that a loaded page has no stories. With the link filter on, it offers Show
 * all stories. The live region is always in the page, so the text is announced once when it
 * appears. With the saved stories as the list, it says that nothing is saved, or that no saved
 * story matches the filters.
 */
@Component({
  selector: 'app-empty-state',
  host: { class: 'state-host' },
  imports: [MatButton, NgIcon],
  providers: [provideIcons({ phosphorMagnifyingGlassMinus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status">
      @if (show()) {
        <div class="state">
          <span class="state-icon"
            ><ng-icon name="phosphorMagnifyingGlassMinus" aria-hidden="true"
          /></span>
          @if (savedEmpty()) {
            <p class="state-message">{{ savedMessage() }}</p>
          } @else if (hasLink()) {
            <p class="state-message">{{ noLinkMessage() }}</p>
            <button matButton="outlined" type="button" (click)="onShowAll()">
              {{ showAll() }}
            </button>
          } @else {
            <p class="state-message">{{ noneMessage() }}</p>
          }
        </div>
      }
    </div>
  `,
})
export class EmptyState {
  private readonly store = inject(StoriesStore);
  private readonly saved = inject(SavedStore);

  /** True when the saved stories are the list, so an empty list has its own text. */
  readonly savedEmpty = input(false);

  protected readonly show = computed(() => this.savedEmpty() || this.store.isEmpty());
  protected readonly hasLink = computed(() => this.store.query().hasLink);
  protected readonly noLinkMessage = translateSignal('empty.noLink');
  protected readonly showAll = translateSignal('empty.showAll');
  private readonly nothingSavedMessage = translateSignal('empty.saved');
  private readonly savedFilteredMessage = translateSignal('empty.savedFiltered');
  protected readonly savedMessage = computed(() => {
    if (this.saved.count() === 0) {
      return this.nothingSavedMessage();
    }
    return this.savedFilteredMessage();
  });
  protected readonly noneMessage = translateSignal('empty.none');

  /** Turns the link filter off. */
  protected onShowAll(): void {
    this.store.setHasLink(false);
  }
}

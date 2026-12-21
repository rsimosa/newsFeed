import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { translateSignal } from '@jsverse/transloco';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorMagnifyingGlassMinus } from '@ng-icons/phosphor-icons/regular';
import { SavedStore } from '../data/saved.store';
import { StoriesStore } from '../data/stories.store';

const SEARCH_INPUT_ID = 'search-input';

/**
 * Tells the reader that a loaded page has no stories. With search text, it names the text and
 * offers Clear search. With only the link filter on, it offers Show all stories. With only the
 * Polls filter on, it says that the feed has no polls and offers Show all types. With only the
 * Trending filter on, it says that the feed has no trending stories and offers Turn off
 * Trending. The live
 * region is always in the page, so the text is announced once when it appears. With the saved
 * stories as the list, it says that nothing is saved, or that no saved story matches the
 * filters.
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
          @if (search() !== '') {
            <p class="state-message">{{ searchMessage() }}</p>
            <button matButton="outlined" type="button" (click)="onClearSearch()">
              {{ clearSearch() }}
            </button>
          } @else if (savedEmpty()) {
            <p class="state-message">{{ savedMessage() }}</p>
          } @else if (hasLink()) {
            <p class="state-message">{{ noLinkMessage() }}</p>
            <button matButton="outlined" type="button" (click)="onShowAll()">
              {{ showAll() }}
            </button>
          } @else if (pollsOnly()) {
            <p class="state-message">{{ noPollsMessage() }}</p>
            <button matButton="outlined" type="button" (click)="onShowAllTypes()">
              {{ showAllTypes() }}
            </button>
          } @else if (trending()) {
            <p class="state-message">{{ noTrendingMessage() }}</p>
            <button matButton="outlined" type="button" (click)="onTurnOffTrending()">
              {{ turnOffTrending() }}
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
  private readonly document = inject(DOCUMENT);

  /** True when the saved stories are the list, so an empty list has its own text. */
  readonly savedEmpty = input(false);

  protected readonly show = computed(() => this.savedEmpty() || this.store.isEmpty());
  protected readonly search = computed(() => this.store.query().search);
  protected readonly hasLink = computed(() => this.store.query().hasLink);
  protected readonly pollsOnly = computed(() => this.store.query().type === 'Poll');
  protected readonly trending = computed(() => this.store.query().trending);
  protected readonly searchMessage = translateSignal('empty.search', { search: this.search });
  protected readonly clearSearch = translateSignal('empty.clearSearch');
  protected readonly noLinkMessage = translateSignal('empty.noLink');
  protected readonly showAll = translateSignal('empty.showAll');
  protected readonly noPollsMessage = translateSignal('empty.polls');
  protected readonly showAllTypes = translateSignal('empty.showAllTypes');
  protected readonly noTrendingMessage = translateSignal('empty.trending');
  protected readonly turnOffTrending = translateSignal('empty.trendingOff');
  private readonly nothingSavedMessage = translateSignal('empty.saved');
  private readonly savedFilteredMessage = translateSignal('empty.savedFiltered');
  protected readonly savedMessage = computed(() => {
    if (this.saved.count() === 0) {
      return this.nothingSavedMessage();
    }
    return this.savedFilteredMessage();
  });
  protected readonly noneMessage = translateSignal('empty.none');

  /** Empties the search text and puts the focus back in the search input. */
  protected onClearSearch(): void {
    this.store.setSearch('');
    this.document.getElementById(SEARCH_INPUT_ID)?.focus();
  }

  /** Turns the Polls filter off. */
  protected onShowAllTypes(): void {
    this.store.setType(null);
  }

  /** Turns the Trending filter off. */
  protected onTurnOffTrending(): void {
    this.store.setTrending(false);
  }

  /** Turns the link filter off. */
  protected onShowAll(): void {
    this.store.setHasLink(false);
  }
}

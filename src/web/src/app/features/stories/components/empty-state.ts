import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorMagnifyingGlassMinus } from '@ng-icons/phosphor-icons/regular';
import { StoriesStore } from '../data/stories.store';

/**
 * Tells the reader that a loaded page has no stories. It has no button, because no filter
 * exists. The live region is always in the page, so the text is announced once when it appears.
 */
@Component({
  selector: 'app-empty-state',
  host: { class: 'state-host' },
  imports: [NgIcon],
  providers: [provideIcons({ phosphorMagnifyingGlassMinus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status">
      @if (show()) {
        <div class="state">
          <span class="state-icon"
            ><ng-icon name="phosphorMagnifyingGlassMinus" aria-hidden="true"
          /></span>
          <p class="state-message">{{ noneMessage() }}</p>
        </div>
      }
    </div>
  `,
})
export class EmptyState {
  private readonly store = inject(StoriesStore);

  protected readonly show = computed(() => this.store.isEmpty());
  protected readonly noneMessage = translateSignal('empty.none');
}

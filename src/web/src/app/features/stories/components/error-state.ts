import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { MatButton } from '@angular/material/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorWarningCircle } from '@ng-icons/phosphor-icons/regular';
import { StoriesStore } from '../data/stories.store';

/** The wait that the text shows as "1 second" and not "1 seconds". */
const ONE_SECOND = 1;

/**
 * Tells the reader that the stories did not load, with a Retry button. The text has no status
 * code and no URL. With a Retry-After wait, it shows the seconds. The live region is always
 * in the page, so the text is announced once when it appears.
 */
@Component({
  selector: 'app-error-state',
  host: { class: 'state-host' },
  imports: [MatButton, NgIcon],
  providers: [provideIcons({ phosphorWarningCircle })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      --state-min-height: 240px;
    }
  `,
  template: `
    <div role="status">
      @if (show()) {
        <div class="state">
          <span class="state-icon"
            ><ng-icon name="phosphorWarningCircle" aria-hidden="true"
          /></span>
          <p class="state-message">{{ title() }}</p>
          <p class="state-hint">{{ hint() }}</p>
          <button matButton="filled" type="button" (click)="store.retry()">
            {{ retry() }}
          </button>
        </div>
      }
    </div>
  `,
})
export class ErrorState {
  protected readonly store = inject(StoriesStore);

  protected readonly show = computed(() => this.store.status() === 'error');
  private readonly seconds = computed(() => this.store.error()?.retryAfterSeconds ?? null);
  private readonly couldNotLoad = translateSignal('error.title');
  private readonly notAvailable = translateSignal('error.unavailable');
  private readonly tooMany = translateSignal('error.rateLimited');
  private readonly somethingWrong = translateSignal('error.unknown');
  private readonly moment = translateSignal('error.moment');
  private readonly waitOne = translateSignal('error.waitOne');
  private readonly wait = translateSignal('error.wait', { seconds: this.seconds });
  protected readonly retry = translateSignal('error.retry');

  protected readonly title = computed(() => {
    const kind = this.store.error()?.kind;
    if (kind === 'rateLimited') {
      return this.tooMany();
    }
    if (kind === 'unavailable') {
      return this.notAvailable();
    }
    return this.couldNotLoad();
  });

  protected readonly hint = computed(() => {
    const seconds = this.seconds();
    if (this.store.error()?.kind === 'unknown') {
      return this.somethingWrong();
    }
    if (seconds === null) {
      return this.moment();
    }
    if (seconds === ONE_SECOND) {
      return this.waitOne();
    }
    return this.wait();
  });
}

import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  computed,
} from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { LoadingScreen } from '../../shared/loading-screen/loading-screen';
import { StoriesStore } from './data/stories.store';

/** The stories page: the heading, the list container, and the loading screen of the first load. */
@Component({
  selector: 'app-stories',
  imports: [LoadingScreen],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showLoadingScreen()) {
      <app-loading-screen animate.leave="screen-leave" />
    }
    <h1 class="visually-hidden">{{ pageTitle() }}</h1>
    <div id="stories-list" tabindex="-1"></div>
  `,
  styles: `
    #stories-list:focus {
      outline: none;
    }
  `,
})
export class Stories {
  protected readonly store = inject(StoriesStore);

  protected readonly pageTitle = translateSignal('page.title');
  private readonly hasLoaded = signal(false);
  private readonly watchFirstLoad = effect(() => {
    if (this.store.status() !== 'loading') {
      this.hasLoaded.set(true);
    }
  });
  protected readonly showLoadingScreen = computed(() => !this.hasLoaded());
}

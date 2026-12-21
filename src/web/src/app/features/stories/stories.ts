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
import { EmptyState } from './components/empty-state';
import { ErrorState } from './components/error-state';
import { StoryTableSkeleton } from './components/story-table-skeleton';
import { StoriesStore } from './data/stories.store';

/** The stories page: the heading, the list container, the skeleton, and the loading screen of the first load. */
@Component({
  selector: 'app-stories',
  imports: [EmptyState, ErrorState, LoadingScreen, StoryTableSkeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showLoadingScreen()) {
      <app-loading-screen animate.leave="screen-leave" />
    }
    <h1 class="visually-hidden">{{ pageTitle() }}</h1>
    <div id="stories-list" tabindex="-1">
      @if (showSkeleton()) {
        <app-story-table-skeleton />
      } @else if (showError()) {
        <app-error-state />
      } @else if (showEmpty()) {
        <app-empty-state />
      }
    </div>
  `,
  styles: `
    :host {
      --row-height: 72px;
      --head-height: 41px;
    }

    @media (max-width: 899px) {
      :host {
        --row-height: 150px;
        --head-height: 0px;
      }
    }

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
  protected readonly showSkeleton = computed(() => this.store.status() === 'loading');
  protected readonly showError = computed(() => this.store.status() === 'error');
  protected readonly showEmpty = computed(() => this.store.isEmpty());
  protected readonly showLoadingScreen = computed(() => !this.hasLoaded());
}

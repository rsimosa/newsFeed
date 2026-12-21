import { ChangeDetectionStrategy, Component, computed, inject, Signal } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { provideIcons } from '@ng-icons/core';
import {
  phosphorBriefcase,
  phosphorSparkle,
  phosphorStar,
  phosphorTrophy,
} from '@ng-icons/phosphor-icons/regular';
import { Segmented, SegmentedOption, SegmentedPick } from '../../../shared/segmented/segmented';
import { FEEDS, Feed } from '../data/stories.models';
import { StoriesStore } from '../data/stories.store';

/**
 * The feed chips of the stories page: a segmented control with one chip for each feed.
 * The chips hold no state. The URL query is the source of the chip that is on.
 */
@Component({
  selector: 'app-feed-chips',
  imports: [Segmented],
  providers: [
    provideIcons({
      phosphorBriefcase,
      phosphorSparkle,
      phosphorStar,
      phosphorTrophy,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-segmented
      class="feeds"
      [options]="feedOptions()"
      [label]="groupLabel()"
      (pick)="onFeed($event)"
    />
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    @media (max-width: 599px) {
      .feeds {
        --segmented-padding: 0.375rem;
        --segmented-text-size: 0.75rem;
        --segmented-icon-display: none;
        --segmented-label-display: none;
        --segmented-short-display: inline;
      }
    }
  `,
})
export class FeedChips {
  private readonly store = inject(StoriesStore);

  protected readonly groupLabel = translateSignal('chips.label');
  private readonly feedIcons: Record<Feed, string> = {
    Top: 'phosphorTrophy',
    New: 'phosphorSparkle',
    Best: 'phosphorStar',
    Job: 'phosphorBriefcase',
  };
  private readonly feedLabels: Record<Feed, Signal<string>> = {
    Top: translateSignal('chips.all'),
    New: translateSignal('chips.new'),
    Best: translateSignal('chips.best'),
    Job: translateSignal('chips.jobs'),
  };

  private readonly shortLabels: Partial<Record<Feed, Signal<string>>> = {
    Top: translateSignal('chips.allShort'),
  };

  protected readonly feedOptions = computed<SegmentedOption[]>(() => {
    const current = this.store.query().feed;
    return FEEDS.map((feed) => ({
      id: feed,
      label: this.feedLabels[feed](),
      icon: this.feedIcons[feed],
      selected: current === feed,
      showLabel: true,
      shortLabel: this.shortLabels[feed]?.(),
    }));
  });

  protected onFeed(pick: SegmentedPick): void {
    const feed = FEEDS.find((candidate) => candidate === pick.id);
    if (feed !== undefined) {
      this.store.setFeed(feed);
    }
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, Signal } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { provideIcons } from '@ng-icons/core';
import {
  phosphorBriefcase,
  phosphorFireSimple,
  phosphorSparkle,
  phosphorStar,
  phosphorTrophy,
} from '@ng-icons/phosphor-icons/regular';
import { Segmented, SegmentedOption, SegmentedPick } from '../../../shared/segmented/segmented';
import { FEEDS, Feed } from '../data/stories.models';
import { StoriesStore } from '../data/stories.store';

const TRENDING_ID = 'trending';

/**
 * The controls of the stories page: a segmented control with one chip for each feed, and the
 * Trending toggle beside it. They hold no state. The URL query is the source of what is on.
 */
@Component({
  selector: 'app-feed-chips',
  imports: [Segmented],
  providers: [
    provideIcons({
      phosphorBriefcase,
      phosphorFireSimple,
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
    <app-segmented
      class="toggles"
      [options]="toggleOptions()"
      [label]="togglesLabel()"
      [multiple]="true"
      (pick)="onToggle($event)"
    />
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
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

      .toggles {
        --segmented-label-display: none;
      }
    }
  `,
})
export class FeedChips {
  private readonly store = inject(StoriesStore);

  protected readonly groupLabel = translateSignal('chips.label');
  protected readonly togglesLabel = translateSignal('chips.options');
  private readonly trendingLabel = translateSignal('chips.trending');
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

  protected readonly toggleOptions = computed<SegmentedOption[]>(() => [
    {
      id: TRENDING_ID,
      label: this.trendingLabel(),
      icon: 'phosphorFireSimple',
      selected: this.store.query().trending,
      showLabel: true,
    },
  ]);

  protected onFeed(pick: SegmentedPick): void {
    const feed = FEEDS.find((candidate) => candidate === pick.id);
    if (feed !== undefined) {
      this.store.setFeed(feed);
    }
  }

  protected onToggle(pick: SegmentedPick): void {
    this.store.setTrending(pick.selected);
  }
}

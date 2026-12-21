import { ChangeDetectionStrategy, Component, computed, inject, model, Signal } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { provideIcons } from '@ng-icons/core';
import {
  phosphorBookmarkSimple,
  phosphorBriefcase,
  phosphorFireSimple,
  phosphorSparkle,
  phosphorStar,
  phosphorTrophy,
} from '@ng-icons/phosphor-icons/regular';
import { Segmented, SegmentedOption, SegmentedPick } from '../../../shared/segmented/segmented';
import { FEEDS, Feed } from '../data/stories.models';
import { SavedStore } from '../data/saved.store';
import { StoriesStore } from '../data/stories.store';

const SAVED_ID = 'saved';
const TRENDING_ID = 'trending';

/**
 * The controls of the stories page: a segmented control with the feeds and Saved, and the Trending
 * toggle beside it. Saved is one more choice in the group, so it replaces the feed. It is off while
 * nothing is saved. Trending narrows the feed or the saved stories.
 */
@Component({
  selector: 'app-feed-chips',
  imports: [Segmented],
  providers: [
    provideIcons({
      phosphorBookmarkSimple,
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
      justify-content: space-between;
      gap: var(--space-3);
      min-width: 0;
    }

    .toggles {
      margin-inline-start: auto;
    }

    @media (max-width: 599px) {
      :host {
        gap: var(--space-2);
      }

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

    @media (max-width: 1599px) {
      .feeds:lang(es) {
        --segmented-label-display: none;
        --segmented-short-display: inline;
      }
    }

    @media (max-width: 411px) {
      .feeds:lang(es) {
        --segmented-padding: 0.1875rem;
      }
    }

    @media (min-width: 900px) {
      :host {
        justify-content: flex-start;
      }
    }
  `,
})
export class FeedChips {
  private readonly store = inject(StoriesStore);
  private readonly saved = inject(SavedStore);

  /** True while the list shows only the saved stories. */
  readonly showSaved = model(false);
  protected readonly groupLabel = translateSignal('chips.label');
  protected readonly togglesLabel = translateSignal('chips.options');
  private readonly savedLabel = translateSignal('chips.saved');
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
    const query = this.store.query();
    const saved = this.showSaved();
    const feeds = FEEDS.map((feed) => ({
      id: feed,
      label: this.feedLabels[feed](),
      icon: this.feedIcons[feed],
      selected: !saved && query.feed === feed,
      showLabel: true,
      shortLabel: this.shortLabels[feed]?.(),
    }));
    const savedOption = {
      id: SAVED_ID,
      label: this.savedLabel(),
      icon: 'phosphorBookmarkSimple',
      selected: saved,
      count: this.saved.count(),
      showLabel: true,
      disabled: this.saved.count() === 0 && !saved,
    };
    return [...feeds, savedOption];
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
    if (pick.id === SAVED_ID) {
      this.showSaved.set(true);
      return;
    }
    this.showSaved.set(false);
    const feed = FEEDS.find((candidate) => candidate === pick.id);
    if (feed !== undefined) {
      this.store.setFeed(feed);
    }
  }

  protected onToggle(pick: SegmentedPick): void {
    this.store.setTrending(pick.selected);
  }
}

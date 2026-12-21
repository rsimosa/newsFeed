import { ChangeDetectionStrategy, Component, computed, inject, model, Signal } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { provideIcons } from '@ng-icons/core';
import {
  phosphorBookmarkSimple,
  phosphorBriefcase,
  phosphorChartBar,
  phosphorEye,
  phosphorFireSimple,
  phosphorQuestion,
  phosphorSparkle,
  phosphorStar,
  phosphorTrophy,
} from '@ng-icons/phosphor-icons/regular';
import { Select, SelectOption } from '../../../shared/select/select';
import { Segmented, SegmentedOption, SegmentedPick } from '../../../shared/segmented/segmented';
import { FEEDS, Feed } from '../data/stories.models';
import { SavedStore } from '../data/saved.store';
import { StoriesStore } from '../data/stories.store';

const SAVED_ID = 'saved';
const TRENDING_ID = 'trending';
const POLLS_ID = 'polls';

/**
 * The controls of the stories page: the feeds and Saved, and the Trending and Polls toggles beside them. The
 * feeds are a segmented control from 900 px, and a select below that width. CSS hides one of the two. Saved is one more choice in the group, so it replaces the feed. It is off while
 * nothing is saved. Trending and Polls narrow the feed or the saved stories. Polls is off on the Job feed, because jobs have no polls.
 */
@Component({
  selector: 'app-feed-chips',
  imports: [Segmented, Select],
  providers: [
    provideIcons({
      phosphorBookmarkSimple,
      phosphorBriefcase,
      phosphorChartBar,
      phosphorEye,
      phosphorFireSimple,
      phosphorQuestion,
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
    <app-select
      class="feed-select"
      [options]="selectOptions()"
      [value]="selectValue()"
      [label]="groupLabel()"
      (valueChange)="onSelect($event)"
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

    .feed-select {
      display: none;
    }

    @media (max-width: 899px) {
      .feeds {
        display: none;
      }

      .feed-select {
        display: block;
        flex: 1 1 0;
        min-width: 0;
      }
    }

    @media (max-width: 599px) {
      :host {
        gap: var(--space-2);
      }

      .toggles {
        --segmented-label-display: none;
      }
    }

    .feeds:lang(es) {
      --segmented-label-display: none;
      --segmented-short-display: inline;
    }

    .toggles:lang(es) {
      --segmented-label-display: none;
    }

    @media (max-width: 1299px) {
      .toggles {
        --segmented-label-display: none;
      }
    }

    @media (min-width: 900px) {
      :host {
        justify-content: flex-start;
        flex-wrap: nowrap;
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
  private readonly pollsLabel = translateSignal('chips.polls');
  private readonly pollsOffOnJobs = translateSignal('chips.pollsOffOnJobs');
  private readonly feedIcons: Record<Feed, string> = {
    Top: 'phosphorTrophy',
    New: 'phosphorSparkle',
    Best: 'phosphorStar',
    Ask: 'phosphorQuestion',
    Show: 'phosphorEye',
    Job: 'phosphorBriefcase',
  };
  private readonly feedLabels: Record<Feed, Signal<string>> = {
    Top: translateSignal('chips.all'),
    New: translateSignal('chips.new'),
    Best: translateSignal('chips.best'),
    Ask: translateSignal('chips.ask'),
    Show: translateSignal('chips.show'),
    Job: translateSignal('chips.jobs'),
  };

  private readonly shortLabels: Partial<Record<Feed, Signal<string>>> = {
    Top: translateSignal('chips.allShort'),
    Ask: translateSignal('chips.askShort'),
    Show: translateSignal('chips.showShort'),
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

  protected readonly selectOptions = computed<SelectOption[]>(() => {
    const count = this.saved.count();
    const feeds = FEEDS.map((feed) => ({ value: feed, label: this.feedLabels[feed]() }));
    const savedOption = {
      value: SAVED_ID,
      label: `${this.savedLabel()} (${count})`,
      disabled: count === 0 && !this.showSaved(),
    };
    return [...feeds, savedOption];
  });

  protected readonly selectValue = computed<string>(() => {
    if (this.showSaved()) {
      return SAVED_ID;
    }
    return this.store.query().feed;
  });

  protected readonly toggleOptions = computed<SegmentedOption[]>(() => {
    const query = this.store.query();
    const onJobs = query.feed === 'Job';
    const polls: SegmentedOption = {
      id: POLLS_ID,
      label: this.pollsLabel(),
      icon: 'phosphorChartBar',
      selected: query.type === 'Poll',
      showLabel: true,
      disabled: onJobs,
    };
    if (onJobs) {
      polls.title = this.pollsOffOnJobs();
    }
    return [
      {
        id: TRENDING_ID,
        label: this.trendingLabel(),
        icon: 'phosphorFireSimple',
        selected: query.trending,
        showLabel: true,
      },
      polls,
    ];
  });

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

  protected onSelect(value: string): void {
    this.onFeed({ id: value, selected: true });
  }

  protected onToggle(pick: SegmentedPick): void {
    if (pick.id === POLLS_ID) {
      if (pick.selected) {
        this.store.setType('Poll');
      } else {
        this.store.setType(null);
      }
      return;
    }
    this.store.setTrending(pick.selected);
  }
}

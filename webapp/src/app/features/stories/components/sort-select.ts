import { ChangeDetectionStrategy, Component, computed, inject, input, Signal } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { Select, SelectOption } from '../../../shared/select/select';
import { SORTS, SortOrder } from '../data/stories.models';
import { StoriesStore } from '../data/stories.store';

/** The sort order of the feed, as a drop-down. */
@Component({
  selector: 'app-sort-select',
  imports: [Select],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
    }
  `,
  template: `
    <app-select
      [options]="options()"
      [value]="store.query().sort"
      [label]="label()"
      [busy]="busy()"
      (valueChange)="onPick($event)"
    />
  `,
})
export class SortSelect {
  protected readonly store = inject(StoriesStore);

  /** True while the feed refreshes. */
  readonly busy = input(false);

  protected readonly label = translateSignal('filter.label');
  private readonly labels: Record<SortOrder, Signal<string>> = {
    rank: translateSignal('filter.rank'),
    points: translateSignal('filter.points'),
    comments: translateSignal('filter.comments'),
    newest: translateSignal('filter.newest'),
  };
  protected readonly options = computed<SelectOption[]>(() =>
    SORTS.map((value) => ({ value, label: this.labels[value]() })),
  );

  /** Changes the order when the picked value is an order of the app. */
  protected onPick(value: string): void {
    const sort = SORTS.find((order) => order === value);
    if (sort !== undefined) {
      this.store.setSort(sort);
    }
  }
}

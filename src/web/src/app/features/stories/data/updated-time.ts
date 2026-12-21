import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { formatRelativeTime } from '../../../shared/format-relative-time';
import { StoriesStore } from './stories.store';

const CLOCK_TICK_MS = 1000;

/** The age of the data as text, such as "6 sec ago". It counts up each second. */
@Injectable({ providedIn: 'root' })
export class UpdatedTime {
  private readonly store = inject(StoriesStore);
  private readonly transloco = inject(TranslocoService);
  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });
  private readonly clock = signal(new Date());
  private readonly tickClock = effect((onCleanup) => {
    const timer = setInterval(() => this.clock.set(new Date()), CLOCK_TICK_MS);
    onCleanup(() => clearInterval(timer));
  });

  readonly time = computed(() => {
    const updatedAt = this.store.updatedAt();
    if (updatedAt === undefined) {
      return '';
    }
    const reference = new Date(Math.max(this.clock().getTime(), new Date(updatedAt).getTime()));
    return formatRelativeTime(updatedAt, this.lang(), reference);
  });
}

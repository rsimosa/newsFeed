import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';
import { MatButton } from '@angular/material/button';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  phosphorCaretDoubleLeft,
  phosphorCaretDoubleRight,
  phosphorCaretLeft,
  phosphorCaretRight,
  phosphorCaretUp,
} from '@ng-icons/phosphor-icons/regular';
import { pageWindow } from './page-window';

/**
 * Paging controls: First, Previous, numbered pages, Next, Last, and a Go to page input.
 * It emits the wanted page. The focus stays on the pressed button, or moves to a working button when the page change disables it. A polite live region announces
 * "Page X of Y" after the shown page changes, never before the first page loads.
 */
@Component({
  selector: 'app-pager',
  imports: [MatButton, MatFormField, MatInput, TranslocoPipe, NgIcon],
  providers: [
    provideIcons({
      phosphorCaretDoubleLeft,
      phosphorCaretDoubleRight,
      phosphorCaretLeft,
      phosphorCaretRight,
      phosphorCaretUp,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="pager" [attr.aria-label]="navLabel()" [attr.aria-busy]="busy()">
      <p class="summary">
        @if (hasPages()) {
          {{ summary() }}
        }
      </p>
      <div class="controls">
        <div class="nav-group">
          <button
            matButton="outlined"
            type="button"
            class="control wide"
            [disabled]="atStart()"
            (click)="goToPage(1)"
          >
            <ng-icon name="phosphorCaretDoubleLeft" aria-hidden="true" />
            <span class="label">{{ first() }}</span>
          </button>
          <button
            matButton="outlined"
            type="button"
            class="control previous"
            [disabled]="atStart()"
            (click)="goToPage(page() - 1)"
          >
            <ng-icon name="phosphorCaretLeft" aria-hidden="true" />
            <span class="label">{{ previous() }}</span>
          </button>
          <button
            matButton="outlined"
            type="button"
            class="control compact"
            aria-haspopup="dialog"
            aria-controls="jump-sheet"
            [attr.aria-expanded]="jumpOpen()"
            [attr.aria-label]="shortStatus() + ', ' + goTo()"
            [disabled]="!hasManyPages()"
            (click)="toggleJump()"
          >
            @if (hasPages()) {
              {{ shortStatus() }}
            }
            <ng-icon name="phosphorCaretUp" aria-hidden="true" />
          </button>
          <ol class="pages wide">
            @for (item of items(); track $index) {
              <li>
                @if (item === 'ellipsis') {
                  <span class="ellipsis" aria-hidden="true">…</span>
                } @else {
                  <button
                    [matButton]="item === page() ? 'filled' : 'outlined'"
                    type="button"
                    class="control"
                    [attr.aria-current]="item === page() ? 'page' : null"
                    [attr.aria-label]="'paging.page' | transloco: { page: item }"
                    (click)="goToPage(item)"
                  >
                    {{ item }}
                  </button>
                }
              </li>
            }
          </ol>
          <button
            matButton="outlined"
            type="button"
            class="control next"
            [disabled]="atEnd()"
            (click)="goToPage(page() + 1)"
          >
            <span class="label">{{ next() }}</span>
            <ng-icon name="phosphorCaretRight" aria-hidden="true" />
          </button>
          <button
            matButton="outlined"
            type="button"
            class="control wide"
            [disabled]="atEnd()"
            (click)="goToPage(pageCount())"
          >
            <span class="label">{{ last() }}</span>
            <ng-icon name="phosphorCaretDoubleRight" aria-hidden="true" />
          </button>
        </div>
        <div
          id="jump-sheet"
          class="go-group"
          role="group"
          [class.open]="jumpOpen()"
          [attr.aria-label]="goTo()"
          (keydown.escape)="closeJump()"
        >
          <mat-form-field class="go-to" appearance="outline" subscriptSizing="dynamic">
            <input
              #goInput
              matInput
              type="number"
              inputmode="numeric"
              pattern="[0-9]*"
              min="1"
              placeholder="#"
              [attr.aria-label]="goTo()"
              [attr.max]="pageCount()"
              (keydown.enter)="submit(goInput.valueAsNumber); $event.preventDefault()"
            />
          </mat-form-field>
          <button
            matButton="filled"
            type="button"
            class="control"
            (click)="submit(goInput.valueAsNumber)"
          >
            {{ go() }}
          </button>
        </div>
      </div>
    </nav>
    <p class="visually-hidden" role="status">{{ liveText() }}</p>
  `,
  styles: `
    :host {
      display: block;
      --page-slot: 40px;
    }

    .pager,
    .controls,
    .nav-group,
    .go-group {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    .pager {
      justify-content: space-between;
      gap: var(--space-4);
    }

    .controls {
      gap: var(--space-4);
    }

    .summary {
      margin: 0;
      color: var(--color-on-surface-variant);
      font-family: var(--font-mono);
      font-size: 12px;
      white-space: nowrap;
    }

    .nav-group,
    .go-group {
      flex-wrap: nowrap;
    }

    .pages {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .control {
      --mat-button-outlined-container-height: 36px;
      --mat-button-filled-container-height: 36px;
      --mat-button-outlined-container-shape: var(--radius);
      --mat-button-filled-container-shape: var(--radius);
      --mat-button-outlined-outline-color: var(--color-outline-variant);
      min-width: 36px;
      padding: 0 var(--space-3);
      font-size: 13px;
    }

    .control ng-icon {
      display: inline-flex;
      font-size: 16px;
    }

    .pages .control {
      width: var(--page-slot);
      padding: 0;
    }

    .ellipsis {
      display: inline-block;
      width: var(--page-slot);
      text-align: center;
      color: var(--color-on-surface-variant);
    }

    .go-to {
      width: 72px;
      --mat-form-field-container-height: 36px;
      --mat-form-field-container-vertical-padding: 6px;
      --mat-form-field-container-text-size: 13px;
    }

    /* A touch browser zooms in on an input under 16px and does not zoom out again. */
    @media (pointer: coarse) {
      .go-to {
        --mat-form-field-container-text-size: 16px;
      }
    }

    .compact {
      display: none;
      color: var(--color-on-surface-variant);
      font-family: var(--font-mono);
      font-size: 12px;
      white-space: nowrap;
    }

    .pager[aria-busy='true'] .control {
      cursor: progress;
    }

    @media (pointer: coarse) {
      :host {
        --page-slot: 44px;
      }

      .control {
        --mat-button-outlined-container-height: 44px;
        --mat-button-filled-container-height: 44px;
        min-width: 44px;
      }
    }

    @media (max-width: 1199px) {
      .label {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    }

    @media (max-width: 1199px) {
      .summary {
        display: none;
      }

      .pager {
        justify-content: flex-end;
      }
    }

    @media (max-width: 899px) {
      .control {
        --mat-button-outlined-container-height: 44px;
        --mat-button-filled-container-height: 44px;
        min-width: 44px;
      }

      .go-to {
        --mat-form-field-container-height: 44px;
        --mat-form-field-container-vertical-padding: 10px;
      }

      .pages.wide,
      .summary {
        display: none;
      }

      .compact {
        display: inline-flex;
        flex: 1 1 auto;
        max-width: 200px;
        font-family: var(--font-mono);
      }

      .pager {
        position: relative;
      }

      .go-group {
        display: none;
      }

      .go-group.open {
        display: flex;
        position: absolute;
        inset-inline: 0;
        bottom: calc(100% + var(--space-2));
        justify-content: center;
        padding: var(--space-3);
        border: 1px solid var(--color-outline-variant);
        border-radius: var(--radius-lg);
        background: var(--color-surface-lowest);
        box-shadow: 0 4px 16px color-mix(in srgb, var(--color-on-surface) 14%, transparent);
      }

      .pager,
      .controls {
        flex: 1 1 auto;
        min-width: 0;
        gap: var(--space-2);
      }

      .nav-group {
        flex: 1 1 auto;
        min-width: 0;
        justify-content: space-between;
      }

      .go-group {
        flex: none;
      }
    }
  `,
})
export class Pager {
  /** The shown page, from 1. Zero means no page has loaded. */
  readonly page = input(0);
  /** The number of pages. Zero means no page has loaded. */
  readonly pageCount = input(0);
  /** The number of stories on all pages. */
  /** The text above the buttons, for example the page and the total. The parent writes it, so the pager holds no copy about stories. */
  readonly summary = input('');
  /** True while a page loads. The buttons stay enabled. */
  readonly busy = input(false);
  /** Emits the page the reader asks for. */
  readonly pageChange = output<number>();

  private shownPage = 0;
  private requested = false;
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly announce = signal(false);

  protected readonly jumpOpen = signal(false);

  protected readonly items = computed(() => pageWindow(this.page(), this.pageCount()));
  protected readonly atStart = computed(() => this.page() <= 1);
  protected readonly atEnd = computed(() => this.page() >= this.pageCount());
  protected readonly hasPages = computed(() => this.page() >= 1 && this.pageCount() >= 1);
  protected readonly hasManyPages = computed(() => this.pageCount() > 1);
  protected readonly navLabel = translateSignal('paging.label');
  protected readonly first = translateSignal('paging.first');
  protected readonly previous = translateSignal('paging.previous');
  protected readonly next = translateSignal('paging.next');
  protected readonly last = translateSignal('paging.last');
  protected readonly goTo = translateSignal('paging.goTo');
  protected readonly go = translateSignal('paging.go');
  protected readonly status = translateSignal('paging.status', {
    page: this.page,
    pageCount: this.pageCount,
  });
  protected readonly shortStatus = translateSignal('paging.short', {
    page: this.page,
    pageCount: this.pageCount,
  });
  protected readonly liveText = computed(() => {
    if (this.announce() && this.hasPages()) {
      return this.status();
    }
    return '';
  });

  constructor() {
    effect(() => {
      const page = this.page();
      untracked(() => this.pageShown(page));
    });
  }

  /** Asks for a page. It closes the jump sheet, because the reader chose a page another way. */
  protected goToPage(page: number): void {
    this.jumpOpen.set(false);
    this.requested = page !== this.page();
    this.pageChange.emit(page);
  }

  /** Opens or closes the jump sheet of the phone layout. Opening moves the focus to the input. */
  protected toggleJump(): void {
    this.jumpOpen.update((open) => !open);
    if (this.jumpOpen()) {
      afterNextRender(() => this.host.querySelector<HTMLInputElement>('.go-group input')?.focus(), {
        injector: this.injector,
      });
    }
  }

  /** Closes the jump sheet and returns the focus to the button that opened it. */
  protected closeJump(): void {
    if (this.jumpOpen()) {
      this.jumpOpen.set(false);
      this.host.querySelector<HTMLButtonElement>('button.compact')?.focus();
    }
  }

  /** Asks for the typed page, kept inside 1 to pageCount. An empty or invalid value does nothing. */
  protected submit(value: number): void {
    if (!Number.isFinite(value) || this.pageCount() < 1) {
      return;
    }
    this.closeJump();
    const target = Math.min(Math.max(Math.trunc(value), 1), this.pageCount());
    this.requested = target !== this.page();
    this.pageChange.emit(target);
  }

  private pageShown(page: number): void {
    if (page < 1) {
      return;
    }
    if (this.shownPage > 0 && this.shownPage !== page) {
      this.announce.set(true);
    }
    this.shownPage = page;
    if (this.requested) {
      afterNextRender(() => this.keepFocus(), { injector: this.injector });
    }
  }

  /** A page change can disable the button that the reader pressed. Then the focus moves to a button that works. */
  private keepFocus(): void {
    this.requested = false;
    const active = this.host.ownerDocument.activeElement;
    const lost =
      active === this.host.ownerDocument.body ||
      (active instanceof HTMLButtonElement && active.disabled && this.host.contains(active)) ||
      (active instanceof HTMLButtonElement &&
        active.closest('ol.pages') !== null &&
        active.getAttribute('aria-current') !== 'page');
    if (!lost) {
      return;
    }
    const isUsable = (button: HTMLButtonElement | undefined): boolean =>
      button !== undefined && !button.disabled && button.offsetParent !== null;
    const current = this.host.querySelector<HTMLButtonElement>('button[aria-current="page"]');
    const neighbours = this.host.querySelectorAll<HTMLButtonElement>(
      'button.previous, button.next',
    );
    const target = [current ?? undefined, ...neighbours].find(isUsable);
    target?.focus();
  }
}

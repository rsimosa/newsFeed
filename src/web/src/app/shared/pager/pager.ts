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
            class="control"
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
          <ol class="pages">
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
            class="control"
            [disabled]="atEnd()"
            (click)="goToPage(pageCount())"
          >
            <span class="label">{{ last() }}</span>
            <ng-icon name="phosphorCaretDoubleRight" aria-hidden="true" />
          </button>
        </div>
        <div class="go-group" role="group" [attr.aria-label]="goTo()">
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

      .summary {
        display: none;
      }

      .pager {
        justify-content: flex-end;
      }
    }
  `,
})
export class Pager {
  /** The shown page, from 1. Zero means no page has loaded. */
  readonly page = input(0);
  /** The number of pages. Zero means no page has loaded. */
  readonly pageCount = input(0);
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

  protected readonly items = computed(() => pageWindow(this.page(), this.pageCount()));
  protected readonly atStart = computed(() => this.page() <= 1);
  protected readonly atEnd = computed(() => this.page() >= this.pageCount());
  protected readonly hasPages = computed(() => this.page() >= 1 && this.pageCount() >= 1);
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

  /** Asks for a page. */
  protected goToPage(page: number): void {
    this.requested = page !== this.page();
    this.pageChange.emit(page);
  }

  /** Asks for the typed page, kept inside 1 to pageCount. An empty or invalid value does nothing. */
  protected submit(value: number): void {
    if (!Number.isFinite(value) || this.pageCount() < 1) {
      return;
    }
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

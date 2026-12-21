import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { NgIcon } from '@ng-icons/core';

/** One part of a segmented control. */
export interface SegmentedOption {
  /** The id that the control sends back when the reader picks the part. */
  id: string;
  /** The accessible name. It shows as text only when `showLabel` is true. */
  label: string;
  /** The name of a registered icon. The parent registers it with `provideIcons`. */
  icon: string;
  /** A number after the icon, for example a count. */
  count?: number;
  selected: boolean;
  disabled?: boolean;
  /** A hint that shows on hover, for example why the part is disabled. */
  title?: string;
  /** Whether the label shows as text, or only the icon shows. */
  showLabel?: boolean;
  /** A shorter text that shows in place of the label on a phone. It must start with the same word as the label. */
  shortLabel?: string;
}

/** The pick of a part: the id and the new state. */
export interface SegmentedPick {
  id: string;
  selected: boolean;
}

/**
 * A group of toggle buttons that wraps Material. It shows the parts it gets and emits the picks.
 * It holds no state, so the parent decides what a pick does.
 * With `multiple` off, the parts are connected and one is on at a time: a highlight slides to the picked part.
 * With `multiple` on, each part is a separate button that the reader turns on and off.
 * The styles use no ::ng-deep: the component has no view encapsulation and scopes its rules with the class `app-segmented`.
 */
@Component({
  selector: 'app-segmented',
  imports: [MatButtonToggle, MatButtonToggleGroup, NgIcon],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-button-toggle-group
      #group
      class="app-segmented"
      [class.single]="!multiple()"
      [class.multiple]="multiple()"
      [multiple]="multiple()"
      [hideSingleSelectionIndicator]="true"
      [hideMultipleSelectionIndicator]="true"
      [attr.aria-label]="label()"
    >
      @for (option of options(); track option.id) {
        <mat-button-toggle
          [value]="option.id"
          [checked]="option.selected"
          [disabled]="option.disabled === true"
          [aria-label]="nameOf(option)"
          [attr.title]="option.title ?? null"
          [disableRipple]="true"
          (change)="onChange(option, $event.source.checked)"
        >
          <ng-icon class="segmented-icon" size="1.125rem" [name]="option.icon" aria-hidden="true" />
          @if (option.showLabel === true) {
            <span class="segmented-label">{{ option.label }}</span>
            <span class="segmented-short">{{ option.shortLabel ?? option.label }}</span>
          }
          @if (option.count !== undefined) {
            &ngsp;
            <span class="segmented-count">{{ option.count }}</span>
          }
        </mat-button-toggle>
      }
    </mat-button-toggle-group>
  `,
  styles: `
    .app-segmented {
      --segmented-height: 2.25rem;
      --mat-button-toggle-shape: var(--radius);
      --mat-button-toggle-height: auto;
      --mat-button-toggle-background-color: var(--color-surface-lowest);
      --mat-button-toggle-text-color: var(--color-on-surface);
      --mat-button-toggle-divider-color: var(--color-outline-variant);
      --mat-button-toggle-selected-state-background-color: var(--color-primary);
      --mat-button-toggle-selected-state-text-color: var(--color-on-primary);
      --mat-button-toggle-disabled-state-background-color: var(--color-surface-lowest);
      --mat-button-toggle-disabled-state-text-color: color-mix(
        in srgb,
        var(--color-on-surface) 38%,
        transparent
      );
      --mat-button-toggle-disabled-selected-state-background-color: var(--color-surface-high);
      --mat-button-toggle-state-layer-color: var(--color-on-surface);
      --mat-button-toggle-label-text-size: 0.8125rem;
      --mat-button-toggle-label-text-weight: 600;
      border-color: var(--color-outline-variant);
    }

    @media (max-width: 899px) {
      .app-segmented {
        --segmented-height: 2.75rem;
      }
    }

    .app-segmented .mat-button-toggle .mat-button-toggle-label-content {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-1);
      min-height: calc(var(--segmented-height) - 0.125rem);
      padding: 0 var(--segmented-padding, var(--space-3));
      font-size: var(--segmented-text-size, inherit);
      line-height: 1;
    }

    .app-segmented .segmented-icon {
      display: var(--segmented-icon-display, inline-flex);
      align-items: center;
      justify-content: center;
      flex: none;
      width: 1.125rem;
      height: 1.125rem;
      font-size: 1.125rem;
    }

    .app-segmented .segmented-label {
      display: var(--segmented-label-display, inline);
    }

    .app-segmented .segmented-short {
      display: var(--segmented-short-display, none);
    }

    .app-segmented .segmented-count {
      font-family: var(--font-mono);
      font-size: 0.75rem;
    }

    /* One on at a time: a highlight slides under the picked part, fast first and then slowing like a spring. */
    .app-segmented.single {
      position: relative;
      border: 1px solid var(--color-outline-variant);
      background: var(--color-surface-lowest);
      --mat-button-toggle-background-color: transparent;
      --mat-button-toggle-divider-color: transparent;
      --mat-button-toggle-selected-state-background-color: transparent;
      --mat-button-toggle-selected-state-text-color: var(--color-primary);
      --slide-inset: 0.1875rem;
    }

    .app-segmented.single::before {
      content: '';
      position: absolute;
      inset-block: var(--slide-inset);
      inset-inline-start: 0;
      width: calc(var(--slide-width, 0px) - 2 * var(--slide-inset));
      transform: translateX(calc(var(--slide-x, 0px) + var(--slide-inset)));
      border-radius: calc(var(--radius) - var(--slide-inset));
      background: color-mix(in srgb, var(--color-primary) 14%, var(--color-surface-lowest));
      box-shadow: inset 0 0 0 1px var(--color-primary);
      opacity: var(--slide-opacity, 0);
      pointer-events: none;
    }

    .app-segmented.single.slide-ready::before {
      transition:
        transform 520ms cubic-bezier(0.34, 1.35, 0.5, 1),
        width 520ms cubic-bezier(0.34, 1.35, 0.5, 1),
        opacity 150ms linear;
    }

    .app-segmented .mat-button-toggle-focus-overlay {
      display: none;
    }

    .app-segmented .mat-button-toggle-button:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: -0.1875rem;
    }

    /* A wider minimum wraps the toolbar at 320 px. */
    .app-segmented.single .mat-button-toggle {
      position: relative;
      z-index: 1;
      min-width: 2.375rem;
      transition:
        color 260ms var(--ease-out),
        background-color 150ms var(--ease-out);
    }

    /* Separate buttons that turn on and off: each one has its own frame and a tinted look when on. */
    .app-segmented.multiple {
      display: flex;
      gap: var(--space-2);
      border: 0;
      background: transparent;
      border-radius: 0;
      --mat-button-toggle-selected-state-background-color: color-mix(
        in srgb,
        var(--color-primary) 14%,
        var(--color-surface-lowest)
      );
      --mat-button-toggle-selected-state-text-color: var(--color-primary);
    }

    .app-segmented.multiple .mat-button-toggle.mat-button-toggle-appearance-standard,
    .app-segmented.multiple
      .mat-button-toggle.mat-button-toggle-appearance-standard
      + .mat-button-toggle {
      min-width: var(--segmented-height);
      border: 1px solid var(--color-outline-variant);
      border-radius: var(--radius);
    }

    .app-segmented.multiple
      .mat-button-toggle.mat-button-toggle-appearance-standard.mat-button-toggle-checked {
      border-color: var(--color-primary);
    }

    .app-segmented .mat-button-toggle {
      transition: background-color 150ms var(--ease-out);
    }

    @media (hover: hover) {
      .app-segmented
        .mat-button-toggle:not(.mat-button-toggle-checked):not(.mat-button-toggle-disabled):hover {
        background: color-mix(in srgb, var(--color-on-surface) 8%, var(--color-surface-lowest));
      }

      .app-segmented.multiple
        .mat-button-toggle.mat-button-toggle-checked:not(.mat-button-toggle-disabled):hover {
        background: color-mix(in srgb, var(--color-primary) 22%, var(--color-surface-lowest));
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .app-segmented .mat-button-toggle,
      .app-segmented.single.slide-ready::before,
      .app-segmented.single .mat-button-toggle {
        transition: none;
      }
    }

    @media (max-width: 599px) {
      .app-segmented .mat-button-toggle .mat-button-toggle-label-content {
        padding: 0 var(--segmented-padding, var(--space-2));
      }

      .app-segmented.multiple {
        gap: var(--space-1);
      }

      .app-segmented.single {
        --slide-inset: 1px;
      }
    }
  `,
})
export class Segmented {
  /** The parts, in the order to show. */
  readonly options = input.required<readonly SegmentedOption[]>();
  /** The accessible name of the group. */
  readonly label = input.required<string>();
  /** Whether the reader can turn on more than one part. */
  readonly multiple = input(false);
  /** Emits the pick of the reader. */
  readonly pick = output<SegmentedPick>();
  private readonly group = viewChild.required<ElementRef<HTMLElement>>('group');

  constructor() {
    afterRenderEffect(() => {
      this.options();
      this.moveHighlight();
    });
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.moveHighlight());
      observer.observe(this.group().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected nameOf(option: SegmentedOption): string {
    if (option.count === undefined) {
      return option.label;
    }
    return `${option.label} ${option.count}`;
  }

  protected onChange(option: SegmentedOption, selected: boolean): void {
    this.pick.emit({ id: option.id, selected });
    requestAnimationFrame(() => this.moveHighlight());
  }

  /** Puts the sliding highlight under the picked part. The CSS transition makes it slide. */
  private moveHighlight(): void {
    const group = this.group().nativeElement;
    const picked = group.querySelector<HTMLElement>('.mat-button-toggle-checked');
    if (picked === null || this.multiple()) {
      group.style.setProperty('--slide-opacity', '0');
      return;
    }
    group.style.setProperty('--slide-x', `${picked.offsetLeft}px`);
    group.style.setProperty('--slide-width', `${picked.offsetWidth}px`);
    group.style.setProperty('--slide-opacity', '1');
    requestAnimationFrame(() => group.classList.add('slide-ready'));
  }
}

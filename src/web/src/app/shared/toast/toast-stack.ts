import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorX } from '@ng-icons/phosphor-icons/regular';
import { Toast } from './toast';

/**
 * The toasts at the top right, as a deck. The newest toast is on top. Each older toast sits a little lower, behind it, smaller,
 * and with no readable text. Pointing at the deck, or moving the focus into it, spreads the toasts into a column from top
 * to bottom, the newest first. A toast closes by itself after a few seconds, but not while the deck is spread.
 * The look follows Sonner (MIT, https://sonner.emilkowal.ski): the radius, the shadow, and the motion. The colors are the theme tokens.
 */
@Component({
  selector: 'app-toast-stack',
  imports: [NgIcon],
  providers: [provideIcons({ phosphorX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="stack"
      [class.open]="toast.messages().length > 0"
      [style.--count]="toast.messages().length"
      [attr.aria-label]="region()"
      role="region"
      aria-live="polite"
      (pointerenter)="toast.hold()"
      (pointerleave)="toast.release()"
      (focusin)="toast.hold()"
      (focusout)="toast.release()"
    >
      @for (message of toast.messages(); track message.id; let index = $index; let newest = $last) {
        <div
          class="toast"
          [class.front]="newest"
          [class.success]="message.kind === 'success'"
          [style.--depth]="toast.messages().length - 1 - index"
          animate.enter="toast-enter"
          animate.leave="toast-leave"
        >
          @if (message.kind === 'success') {
            <svg class="icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
              />
            </svg>
          }
          <span class="text">{{ message.text }}</span>
          <button
            type="button"
            class="close"
            [attr.aria-label]="close()"
            (click)="toast.dismiss(message.id)"
          >
            <ng-icon name="phosphorX" aria-hidden="true" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .stack {
      --toast-height: 54px;
      --peek: 14px;
      --gap: 14px;
      position: fixed;
      inset-block-start: 72px;
      inset-inline-end: var(--space-4);
      z-index: 1000;
      width: min(300px, calc(100vw - 2 * var(--space-4)));
      height: calc(var(--toast-height) + max(var(--count) - 1, 0) * var(--peek));
      transition: height 250ms var(--ease-out);
      pointer-events: none;
    }

    .stack.open {
      pointer-events: auto;
    }

    .stack:hover,
    .stack:focus-within {
      height: calc(
        var(--toast-height) + max(var(--count) - 1, 0) * (var(--toast-height) + var(--gap))
      );
    }

    .toast {
      --toast-bg: var(--color-surface-lowest);
      --toast-border: var(--color-outline-variant);
      --toast-text: var(--color-on-surface);
      position: absolute;
      inset-inline: 0;
      inset-block-start: 0;
      z-index: calc(10 - var(--depth));
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--space-2);
      height: var(--toast-height);
      padding: 0 var(--space-3) 0 var(--space-4);
      border: 1px solid var(--toast-border);
      border-radius: 12px;
      background: var(--toast-bg);
      color: var(--toast-text);
      font-size: 0.85rem;
      font-weight: 500;
      box-shadow: 0 4px 12px color-mix(in srgb, var(--color-on-surface) 14%, transparent);
      transform-origin: top center;
      transform: translateY(calc(var(--depth) * var(--peek))) scale(calc(1 - var(--depth) * 0.05));
      transition: transform 250ms var(--ease-out);
    }

    .toast.success {
      --toast-bg: var(--color-success-container);
      --toast-border: var(--color-success-outline);
      --toast-text: var(--color-on-success-container);
    }

    .stack:hover .toast,
    .stack:focus-within .toast {
      transform: translateY(calc(var(--depth) * (var(--toast-height) + var(--gap))));
    }

    .toast > * {
      transition: opacity 200ms var(--ease-out);
    }

    .toast:not(.front) > * {
      opacity: 0;
    }

    .stack:hover .toast > *,
    .stack:focus-within .toast > * {
      opacity: 1;
    }

    .icon {
      flex: none;
      width: 20px;
      height: 20px;
    }

    .text {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .close {
      flex: none;
      display: inline-grid;
      place-items: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: 0;
      border-radius: var(--radius);
      background: transparent;
      color: inherit;
      font-size: 16px;
      cursor: pointer;
    }

    .close:hover {
      background: color-mix(in srgb, currentColor 15%, transparent);
    }

    .toast-enter {
      animation: toast-in 300ms var(--ease-out);
    }

    .toast-leave {
      animation: toast-out 150ms var(--ease-exit) forwards;
    }

    @keyframes toast-in {
      from {
        opacity: 0;
        translate: 0 -24px;
      }
    }

    @keyframes toast-out {
      to {
        opacity: 0;
      }
    }

    @media (max-width: 899px) {
      .stack {
        --toast-height: 46px;
      }

      .toast {
        padding: 0 var(--space-2) 0 var(--space-3);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .stack,
      .toast,
      .toast > * {
        transition: none;
      }

      .toast-enter,
      .toast-leave {
        animation: none;
      }
    }
  `,
})
export class ToastStack {
  protected readonly toast = inject(Toast);
  protected readonly close = translateSignal('toast.close');
  protected readonly region = translateSignal('toast.region');
}

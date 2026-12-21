import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { MatIconButton } from '@angular/material/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorMoon, phosphorSun } from '@ng-icons/phosphor-icons/regular';
import { ThemeService } from '../../core/theme.service';

/** A toggle button for the dark theme. The icon shows the theme that a press will set. */
@Component({
  selector: 'app-theme-toggle',
  imports: [MatIconButton, NgIcon],
  providers: [provideIcons({ phosphorMoon, phosphorSun })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      matIconButton
      type="button"
      class="toggle"
      [class.animated]="animated()"
      [attr.aria-pressed]="isDark()"
      [attr.aria-label]="label()"
      (click)="toggle()"
    >
      <ng-icon class="icon" [class.shown]="isDark()" name="phosphorSun" aria-hidden="true" />
      <ng-icon class="icon" [class.shown]="!isDark()" name="phosphorMoon" aria-hidden="true" />
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
    }

    .toggle {
      --mat-icon-button-state-layer-size: 36px;
      --mat-icon-button-icon-size: 18px;
      --mat-icon-button-container-shape: var(--radius);
      border: 1px solid var(--color-outline-variant);
      border-radius: var(--radius);
      display: inline-grid;
      place-items: center;
    }

    .icon {
      grid-area: 1 / 1;
      opacity: 0;
    }

    .icon.shown {
      opacity: 1;
    }

    .animated .icon.shown {
      animation: icon-in 600ms ease-in-out;
    }

    .animated .icon:not(.shown) {
      animation: icon-out 600ms ease-in-out;
    }

    @keyframes icon-in {
      from {
        opacity: 0;
        transform: rotate(-90deg);
      }
    }

    @keyframes icon-out {
      from {
        opacity: 1;
        transform: none;
      }
      to {
        opacity: 0;
        transform: rotate(90deg);
      }
    }

    @media (pointer: coarse), (max-width: 899px) {
      .toggle {
        --mat-icon-button-state-layer-size: 44px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .animated .icon.shown {
        animation-name: icon-fade-in;
      }

      .animated .icon:not(.shown) {
        animation-name: icon-fade-out;
      }

      @keyframes icon-fade-in {
        from {
          opacity: 0;
        }
      }

      @keyframes icon-fade-out {
        from {
          opacity: 1;
        }
        to {
          opacity: 0;
        }
      }
    }
  `,
})
export class ThemeToggle {
  private readonly themes = inject(ThemeService);
  protected readonly isDark = computed(() => this.themes.theme() === 'dark');
  protected readonly label = translateSignal('theme.dark');
  protected readonly animated = signal(false);

  protected toggle(): void {
    this.animated.set(true);
    if (this.isDark()) {
      this.themes.setTheme('light');
    } else {
      this.themes.setTheme('dark');
    }
  }
}

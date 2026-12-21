import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { readStored, writeStored } from './stored-value';

/** One theme of the app. */
export type Theme = 'light' | 'dark';

/** The localStorage key that holds the chosen theme. */
export const THEME_KEY = 'newsfeed.theme';

/** The class on the html element while a theme switch repaints. The rule in styles.scss turns transitions off. */
export const THEME_SWITCHING_CLASS = 'theme-switching';

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

function systemTheme(): Theme {
  if (globalThis.matchMedia?.(DARK_QUERY).matches) {
    return 'dark';
  }
  return 'light';
}

/**
 * The active theme. A saved theme shows as the data-theme attribute on the html element.
 * With no saved theme the element has no attribute and the system choice applies.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly saved = readStored(THEME_KEY);
  private readonly current = signal<Theme>(isTheme(this.saved) ? this.saved : systemTheme());
  private followsSystem = !isTheme(this.saved);
  private switchCount = 0;

  /** The active theme. */
  readonly theme = this.current.asReadonly();

  constructor() {
    if (isTheme(this.saved)) {
      this.apply(this.saved);
    }
    globalThis.matchMedia?.(DARK_QUERY).addEventListener?.('change', () => {
      if (this.followsSystem) {
        this.current.set(systemTheme());
      }
    });
  }

  /** Makes a theme active and saves the choice. A browser with view transitions fades from the old colors to the new ones. */
  setTheme(theme: Theme): void {
    writeStored(THEME_KEY, theme);
    this.followsSystem = false;
    this.current.set(theme);
    const change = (): void => {
      this.pauseTransitions();
      this.apply(theme);
    };
    if (typeof this.document.startViewTransition === 'function') {
      this.document.startViewTransition(change);
    } else {
      change();
    }
  }

  /**
   * Turns transitions off until the new colors have painted. The class must stay for two frames:
   * the first callback runs before the style pass that applies the new theme, the second after it.
   */
  private pauseTransitions(): void {
    const root = this.document.documentElement;
    const id = ++this.switchCount;
    root.classList.add(THEME_SWITCHING_CLASS);
    if (typeof globalThis.requestAnimationFrame !== 'function') {
      root.classList.remove(THEME_SWITCHING_CLASS);
      return;
    }
    globalThis.requestAnimationFrame(() => {
      globalThis.requestAnimationFrame(() => {
        if (id === this.switchCount) {
          root.classList.remove(THEME_SWITCHING_CLASS);
        }
      });
    });
  }

  private apply(theme: Theme): void {
    this.document.documentElement.dataset['theme'] = theme;
  }
}

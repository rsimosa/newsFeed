import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { translateSignal } from '@jsverse/transloco';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorLinkSimple } from '@ng-icons/phosphor-icons/regular';
import { StoriesStore } from './features/stories/data/stories.store';
import { UpdatedTime } from './features/stories/data/updated-time';
import { LanguageSwitch } from './shared/language-switch/language-switch';
import { ThemeToggle } from './shared/theme-toggle/theme-toggle';
import { ToastStack } from './shared/toast/toast-stack';

/** The app shell: a skip link, the header, and the outlet of the page. */
@Component({
  selector: 'app-root',
  imports: [LanguageSwitch, NgIcon, RouterOutlet, ThemeToggle, ToastStack],
  providers: [provideIcons({ phosphorLinkSimple })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip" href="#stories-list" (click)="skipToList($event)">{{ skip() }}</a>
    <header>
      <div class="inner">
        <a class="brand" href="/" (click)="goHome($event)">
          <span class="logo"><ng-icon name="phosphorLinkSimple" aria-hidden="true" /></span>
          <span class="brand-name">{{ brand() }}</span>
        </a>
        <div class="header-controls">
          @if (store.updatedAt()) {
            <span class="updated">{{ updated() }}</span>
          }
          <app-language-switch />
          <app-theme-toggle />
        </div>
      </div>
    </header>
    <main>
      <router-outlet />
    </main>
    <app-toast-stack />
  `,
  styles: `
    .skip {
      position: absolute;
      inset-block-start: var(--space-2);
      inset-inline-start: var(--space-2);
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 var(--space-4);
      background: var(--color-bg);
      border-radius: var(--radius);
      color: var(--color-link);
      z-index: 20;
      transform: translateY(-300%);
    }

    .skip:focus-visible {
      transform: none;
    }

    header {
      position: sticky;
      inset-block-start: 0;
      z-index: 10;
      background: var(--color-surface-lowest);
      border-bottom: 1px solid var(--color-outline-variant);
      color: var(--color-on-surface);
    }

    main {
      max-width: 1280px;
      margin-inline: auto;
      padding: 24px;
    }

    .inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-4) var(--space-5);
      max-width: 1280px;
      min-height: 64px;
      margin-inline: auto;
      padding-inline: 24px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 44px;
      color: inherit;
      text-decoration: none;
    }

    .logo {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: var(--radius);
      background: var(--color-primary);
      color: var(--color-on-primary);
      font-size: 20px;
    }

    .brand-name {
      font-family: var(--font-display);
      font-size: 18px;
      font-weight: 600;
    }

    .updated {
      margin-inline-end: var(--space-2);
      color: var(--color-on-surface-variant);
      font-family: var(--font-mono);
      font-size: 12px;
    }

    .header-controls {
      margin-inline-start: auto;
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    @media (max-width: 899px) {
      main {
        padding: 16px;
      }

      .inner {
        flex-wrap: wrap;
        gap: var(--space-2) var(--space-3);
        padding-block: var(--space-2);
        padding-inline: 12px;
      }

      .brand-name {
        font-size: 16px;
      }

      .updated {
        display: none;
      }
    }
  `,
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly updatedTime = inject(UpdatedTime);
  protected readonly store = inject(StoriesStore);

  protected readonly brand = translateSignal('app.brand');
  protected readonly skip = translateSignal('list.skip');
  protected readonly updated = translateSignal('header.updated', { time: this.updatedTime.time });

  /**
   * Handles a click on the banner. On another page it opens the home page. On the home page it
   * scrolls to the top, with no animation for a reader who prefers reduced motion. A click with a
   * modifier key keeps the browser default, so that the reader can open the link in a new tab.
   */
  protected goHome(event: MouseEvent): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    const path = this.router.url.split(/[?#]/)[0];
    if (path !== '/') {
      void this.router.navigateByUrl('/');
      return;
    }
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  /** Moves the focus to the list. A plain fragment link would leave the page, because of the base href. */
  protected skipToList(event: Event): void {
    event.preventDefault();
    this.document.getElementById('stories-list')?.focus();
  }
}

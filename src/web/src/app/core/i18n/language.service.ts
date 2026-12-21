import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';
import { translateSignal, TranslocoService } from '@jsverse/transloco';

/** The languages of the app. */
export const LANGUAGES = ['en', 'es'] as const;

/** One language of the app. */
export type Language = (typeof LANGUAGES)[number];

/** Tells whether a value is a language of the app. */
export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value);
}

function initialLanguage(): Language {
  const browser = globalThis.navigator?.language?.split('-')[0]?.toLowerCase();
  if (isLanguage(browser)) {
    return browser;
  }
  return 'en';
}

/**
 * The active language. The first language is the browser language when the app has a file for it, then English.
 * A change sets the active language, the lang attribute and the title of the page.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private readonly title = translateSignal('app.title');
  private readonly current = signal<Language>(initialLanguage());

  /** The active language. */
  readonly language = this.current.asReadonly();

  constructor() {
    this.transloco.setActiveLang(this.current());
    effect(() => {
      this.document.documentElement.lang = this.current();
      this.document.title = this.title();
    });
  }

  /** Makes a language active. */
  setLanguage(language: Language): void {
    this.current.set(language);
    this.transloco.setActiveLang(language);
  }
}

import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';
import { translateSignal, TranslocoService } from '@jsverse/transloco';
import { readStored, writeStored } from '../stored-value';

/** The languages of the app. */
export const LANGUAGES = ['en', 'es'] as const;

/** One language of the app. */
export type Language = (typeof LANGUAGES)[number];

/** The localStorage key that holds the chosen language. */
export const LANGUAGE_KEY = 'newsfeed.language';

/** Tells whether a value is a language of the app. */
export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value);
}

function initialLanguage(): Language {
  const saved = readStored(LANGUAGE_KEY);
  if (isLanguage(saved)) {
    return saved;
  }
  const browser = globalThis.navigator?.language?.split('-')[0]?.toLowerCase();
  if (isLanguage(browser)) {
    return browser;
  }
  return 'en';
}

/**
 * The active language. The first language is the saved one, then the browser language, then English.
 * A change saves the choice and sets the lang attribute and the title of the page.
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

  /** Makes a language active and saves the choice. */
  setLanguage(language: Language): void {
    writeStored(LANGUAGE_KEY, language);
    this.current.set(language);
    this.transloco.setActiveLang(language);
  }
}

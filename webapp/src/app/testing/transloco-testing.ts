import { TranslocoTestingModule } from '@jsverse/transloco';
import en from '../core/i18n/en.json';
import es from '../core/i18n/es.json';

/** Transloco for tests: English and Spanish, loaded from the real files. */
export const translocoTesting = TranslocoTestingModule.forRoot({
  langs: { en, es },
  translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en', fallbackLang: 'en' },
  preloadLangs: true,
});

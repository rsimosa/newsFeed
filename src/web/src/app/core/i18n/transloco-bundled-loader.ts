import { Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import en from './en.json';
import es from './es.json';

const TRANSLATIONS: Record<string, Translation> = { en, es };

/** Gives the translations of a language from the files that the build puts in the bundle. */
@Injectable({ providedIn: 'root' })
export class TranslocoBundledLoader implements TranslocoLoader {
  /** Gets the translations of one language. */
  getTranslation(lang: string): Observable<Translation> {
    return of(TRANSLATIONS[lang] ?? {});
  }
}

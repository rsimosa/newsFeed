import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { translateSignal } from '@jsverse/transloco';
import { isLanguage, LanguageService } from '../../core/i18n/language.service';
import { Select } from '../select/select';

/** A select with the two languages. Each name shows in its own language. */
@Component({
  selector: 'app-language-switch',
  imports: [Select],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-select
      [options]="options()"
      [value]="languages.language()"
      [label]="label()"
      (valueChange)="onPick($event)"
    />
  `,
  styles: `
    :host {
      display: inline-flex;
      width: 5.75rem;
    }

    app-select {
      width: 100%;
    }
  `,
})
export class LanguageSwitch {
  protected readonly languages = inject(LanguageService);
  protected readonly label = translateSignal('language.label');
  private readonly english = translateSignal('language.en');
  private readonly spanish = translateSignal('language.es');

  /** Changes the language when the picked value is a language of the app. */
  protected onPick(value: string): void {
    if (isLanguage(value)) {
      this.languages.setLanguage(value);
    }
  }

  protected readonly options = computed(() => [
    { value: 'en', label: this.english() },
    { value: 'es', label: this.spanish() },
  ]);
}

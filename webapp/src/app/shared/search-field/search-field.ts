import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatFormField, MatPrefix, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { phosphorMagnifyingGlass, phosphorX } from '@ng-icons/phosphor-icons/regular';

/**
 * A search input that wraps Material. It shows the text it gets, emits each change, and shows
 * a clear button while the text is not empty. The parent decides what a change does.
 */
@Component({
  selector: 'app-search-field',
  imports: [MatFormField, MatInput, MatPrefix, MatSuffix, MatIconButton, NgIcon],
  providers: [provideIcons({ phosphorMagnifyingGlass, phosphorX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-form-field class="field" appearance="outline" subscriptSizing="dynamic">
      <ng-icon matPrefix name="phosphorMagnifyingGlass" aria-hidden="true" />
      <input
        [id]="inputId()"
        #field
        matInput
        type="search"
        autocomplete="off"
        [attr.aria-label]="label()"
        [maxLength]="maxLength()"
        [placeholder]="placeholder()"
        [value]="value()"
        (input)="onInput($event)"
      />
      @if (value() !== '') {
        <button
          matIconButton
          matSuffix
          type="button"
          [attr.aria-label]="clearLabel()"
          (click)="clear()"
        >
          <ng-icon name="phosphorX" aria-hidden="true" />
        </button>
      }
    </mat-form-field>
  `,
  styles: `
    :host {
      display: block;
    }

    .field {
      width: 100%;
      --mat-form-field-container-height: 36px;
      --mat-form-field-container-vertical-padding: 6px;
    }

    /* A touch browser zooms in on an input under 16px and does not zoom out again. */
    @media (pointer: coarse) {
      .field {
        --mat-form-field-container-text-size: 16px;
      }
    }

    ng-icon[matPrefix] {
      margin-inline: var(--space-3) var(--space-2);
      font-size: 16px;
      color: var(--color-on-surface-variant);
    }

    input::-webkit-search-cancel-button {
      appearance: none;
    }
  `,
})
export class SearchField {
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  /** The text in the input. */
  readonly value = input.required<string>();
  /** The accessible name of the input. */
  readonly label = input.required<string>();
  /** The hint that shows while the input is empty. */
  readonly placeholder = input('');
  /** The accessible name of the clear button. */
  readonly clearLabel = input.required<string>();
  /** The most characters that the input takes. */
  readonly maxLength = input(100);
  /** The id of the input element, so that other code can move the focus to it. */
  readonly inputId = input('');
  /** Emits the new text after each change, and an empty text after Clear. */
  readonly valueChange = output<string>();

  protected onInput(event: Event): void {
    this.valueChange.emit((event.target as HTMLInputElement).value);
  }

  /** Empties the text and puts the focus back in the input. */
  protected clear(): void {
    this.valueChange.emit('');
    this.field().nativeElement.focus();
  }
}

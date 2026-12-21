import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatFormField } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';

/** One choice of a select: the value that the app uses and the text that the reader sees. */
export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  /** True when the reader cannot pick the option. */
  disabled?: boolean;
}

/**
 * A select that wraps Material. It shows the options it gets, marks the current value, and
 * emits the value that the reader picks. It holds no state of its own, so the parent decides.
 */
@Component({
  selector: 'app-select',
  imports: [MatFormField, MatSelect, MatOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-form-field class="select-field" appearance="outline" subscriptSizing="dynamic">
      <mat-select
        panelClass="select-panel"
        [aria-label]="label()"
        [attr.aria-busy]="busy()"
        [value]="value()"
        (selectionChange)="valueChange.emit($event.value)"
      >
        @for (option of options(); track option.value) {
          <mat-option [value]="option.value" [disabled]="option.disabled === true">{{
            option.label
          }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
  styles: `
    :host {
      display: block;
    }

    .select-field {
      width: 100%;
    }
  `,
})
export class Select {
  /** The choices, in the order to show. */
  readonly options = input.required<readonly SelectOption[]>();
  /** The value that is chosen now. */
  readonly value = input.required<string>();
  /** The accessible name of the select. */
  readonly label = input.required<string>();
  /** Whether the data behind the select loads now. */
  readonly busy = input(false);
  /** Emits the value that the reader picks. */
  readonly valueChange = output<string>();
}

import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { LucideEye, LucideEyeOff } from '@lucide/angular';

export type MenuIcon = 'profile' | 'security' | 'space' | 'admin' | 'signout';

export interface Option {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly subtitle?: string;
  readonly icon?: MenuIcon;
  readonly tone?: 'gold' | 'indigo' | 'violet' | 'rose';
}

@Component({
  selector: 'oc-field',
  host: { '[attr.id]': 'null' },
  imports: [ReactiveFormsModule, LucideEye, LucideEyeOff],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label [for]="id()"
      >{{ label() }}
      @if (required()) {
        <span aria-hidden="true">*</span>
      }
    </label>
    @switch (type()) {
      @case ('textarea') {
        <textarea
          class="oc-input"
          [id]="id()"
          [formControl]="control()"
          [readOnly]="readOnly()"
          [required]="required()"
          [attr.maxlength]="maxLength()"
          [attr.aria-invalid]="!!error()"
          [attr.aria-describedby]="description()"
          [attr.data-testid]="testId() || null"
          [rows]="rows()"
          [placeholder]="hint()"
          dir="auto"
        ></textarea>
      }
      @case ('select') {
        <select
          class="oc-input"
          [id]="id()"
          [formControl]="control()"
          [required]="required()"
          [attr.aria-invalid]="!!error()"
          [attr.aria-describedby]="description()"
          [attr.data-testid]="testId() || null"
        >
          @for (option of options(); track option.value) {
            <option [value]="option.value" [disabled]="option.disabled">{{ option.label }}</option>
          }
        </select>
      }
      @default {
        <div class="oc-row">
          <input
            class="oc-input"
            [type]="revealed() && type() === 'password' ? 'text' : type()"
            [id]="id()"
            [formControl]="control()"
            [readOnly]="readOnly()"
            [required]="required()"
            [attr.maxlength]="maxLength()"
            [attr.inputmode]="inputMode() || null"
            [attr.aria-invalid]="!!error()"
            [attr.aria-describedby]="description()"
            [attr.autocomplete]="autocomplete() || null"
            [attr.data-testid]="testId() || null"
            [placeholder]="hint()"
            [attr.dir]="direction()"
          />
          @if (type() === 'password' && revealLabel()) {
            <button
              type="button"
              class="oc-btn secondary icon"
              [disabled]="control().disabled"
              [attr.aria-pressed]="revealed()"
              [attr.aria-label]="revealLabel()"
              (click)="revealed.set(!revealed())"
            >
              @if (revealed()) {
                <svg lucideEyeOff aria-hidden="true"></svg>
              } @else {
                <svg lucideEye aria-hidden="true"></svg>
              }
            </button>
          }
        </div>
      }
    }
    @if (help()) {
      <small [id]="id() + '-help'">{{ help() }}</small>
    }
    @if (error()) {
      <small role="alert" [id]="id() + '-error'">{{ error() }}</small>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.35rem;
      align-content: start;
      min-width: 0;
    }
    .oc-row input {
      flex: 1;
      min-width: 3rem;
    }
    small[role='alert'] {
      color: var(--danger);
    }
    textarea {
      resize: vertical;
    }
  `,
})
export class Field {
  readonly label = input.required<string>();
  readonly id = input.required<string>();
  readonly type = input<
    'text' | 'email' | 'password' | 'date' | 'select' | 'textarea' | 'search' | 'number'
  >('text');
  readonly options = input<readonly Option[]>([]);
  readonly control = input.required<FormControl<string>>();
  readonly help = input('');
  readonly hint = input('');
  readonly error = input('');
  readonly required = input(false);
  readonly readOnly = input(false);
  readonly autocomplete = input('');
  readonly revealLabel = input('');
  readonly maxLength = input<number | null>(null);
  readonly inputMode = input('');
  readonly dir = input<'auto' | 'ltr' | 'rtl' | ''>('');
  readonly rows = input(3);
  readonly testId = input('');
  protected readonly revealed = signal(false);
  protected readonly direction = computed(() => {
    const explicit = this.dir();
    if (explicit) return explicit;
    return this.type() === 'email' || this.type() === 'date' ? 'ltr' : 'auto';
  });
  protected readonly description = computed(
    () =>
      [this.help() ? this.id() + '-help' : '', this.error() ? this.id() + '-error' : '']
        .filter(Boolean)
        .join(' ') || null,
  );
}

@Component({
  selector: 'oc-choice',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (kind() === 'radio') {
      <fieldset>
        <legend class="oc-label">{{ label() }}</legend>
        @for (option of options(); track option.value) {
          <label class="oc-check">
            <input type="radio" [name]="name()" [formControl]="value()" [value]="option.value" />{{
              option.label
            }}</label
          >
        }
      </fieldset>
    } @else {
      <label class="oc-check"
        ><input
          type="checkbox"
          [formControl]="checked()"
          [indeterminate]="mixed() && kind() === 'checkbox'"
          [attr.role]="kind() === 'switch' ? 'switch' : null"
          [attr.data-testid]="testId() || null"
        />{{ label() }}</label
      >
    }
  `,
})
export class Choice {
  readonly kind = input<'checkbox' | 'switch' | 'radio'>('checkbox');
  readonly label = input.required<string>();
  readonly name = input('');
  readonly mixed = input(false);
  readonly options = input<readonly Option[]>([]);
  readonly checked = input(new FormControl(false, { nonNullable: true }));
  readonly value = input(new FormControl('', { nonNullable: true }));
  readonly testId = input('');
}

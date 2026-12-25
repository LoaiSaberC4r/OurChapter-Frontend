import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@core/i18n/i18n';
import { Choice, Field } from '@shared/forms/fields';
import { Button } from '@shared/ui/buttons';
import { Modal } from '@shared/ui/modal';
import { Fixtures } from './fixtures';

@Component({
  selector: 'oc-sample-form',
  imports: [TranslatePipe, Choice, Field, Button, ReactiveFormsModule, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="oc-stack" [formGroup]="form" autocomplete="off" (ngSubmit)="check()">
      <p>{{ 'ui-catalog.noCredential' | t }}</p>
      <div class="oc-cluster">
        <oc-field
          type="email"
          id="sample-email"
          [label]="'ui-catalog.email' | t"
          [help]="'ui-catalog.emailHint' | t"
          [required]="true"
          [error]="email.invalid && email.touched ? ('ui-catalog.emailError' | t) : ''"
          [control]="email"
          autocomplete="off"
        />
        <oc-field
          type="password"
          id="sample-password"
          [label]="'ui-catalog.password' | t"
          [revealLabel]="'ui-catalog.showPassword' | t"
          [control]="form.controls.password"
          autocomplete="new-password"
        />
        <oc-field
          id="sample-title"
          [label]="'ui-catalog.titleField' | t"
          [control]="form.controls.title"
        />
        <oc-field
          id="sample-date"
          type="date"
          [label]="'ui-catalog.occurrence' | t"
          [control]="form.controls.date"
        />
        <oc-field
          id="sample-orientation"
          type="select"
          [label]="'ui-catalog.orientation' | t"
          [options]="fixture.orientations()"
          [control]="form.controls.orientation"
        />
        <oc-field
          id="sample-caption"
          type="textarea"
          [label]="'ui-catalog.notes' | t"
          [control]="form.controls.caption"
        />
        <oc-field
          id="sample-readonly"
          [label]="'ui-catalog.inactive' | t"
          [readOnly]="true"
          [control]="form.controls.title"
        />
        <oc-field
          id="sample-disabled"
          [label]="'ui-catalog.unavailable' | t"
          [control]="form.controls.disabledField"
        />
      </div>
      <div class="oc-cluster">
        <oc-choice [label]="'ui-catalog.showDates' | t" [checked]="form.controls.dates" />
        <oc-choice
          kind="switch"
          [label]="'ui-catalog.showCover' | t"
          [checked]="form.controls.cover"
        />
        <oc-choice
          kind="radio"
          name="sample-view"
          [label]="'ui-catalog.menu' | t"
          [options]="fixture.views()"
          [value]="form.controls.view"
        />
      </div>
      <div class="oc-row">
        <button ocButton kind="submit">{{ 'ui-catalog.hello' | t }}</button>
        <button ocButton variant="danger" (click)="confirm.open()">
          {{ 'ui-catalog.reset' | t }}
        </button>
        @if (checked() && form.valid) {
          <span role="status">{{ 'ui-catalog.valid' | t }}</span>
        }
      </div>
    </form>
    <oc-modal
      #confirm
      [heading]="'ui-catalog.ask' | t"
      [closeLabel]="'common.close' | t"
      [cancelLabel]="'common.cancel' | t"
      [confirmLabel]="'ui-catalog.reset' | t"
      [danger]="true"
      (confirmed)="form.reset(); checked.set(false)"
    />
  `,
})
export class SampleForm {
  protected readonly fixture = inject(Fixtures);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: '',
    title: '',
    date: '',
    orientation: 'portrait',
    caption: '',
    dates: true,
    cover: false,
    view: 'grid',
    disabledField: { value: '', disabled: true },
  });
  protected readonly checked = signal(false);
  protected readonly email = this.form.controls.email;
  protected check() {
    this.form.markAllAsTouched();
    this.checked.set(true);
  }
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TranslatePipe } from '@core/i18n/i18n';
import { FilePicker, Progress } from '@shared/ui/files';

@Component({
  selector: 'oc-transfer-samples',
  imports: [FilePicker, Progress, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div class="oc-stack">
    <oc-picker [label]="'ui-catalog.drop' | t" (picked)="select($event)" />
    @for (file of files(); track $index; let n = $index) {
      <oc-progress
        [name]="file"
        [status]="'ui-catalog.selected' | t"
        [cancelLabel]="'common.cancel' | t"
        (cancelled)="remove(n)"
      />
    } @empty {
      <p>{{ 'ui-catalog.emptyFile' | t }}</p>
    }
    <div class="oc-cluster">
      @for (state of states; track state; let n = $index) {
        <oc-progress
          class="oc-panel"
          [name]="'ui-catalog.titleMeta' | t: { number: n + 1 }"
          [status]="'ui-catalog.' + state | t"
          [value]="
            state === 'ready' ? 100 : state === 'uploading' ? 42 : state === 'paused' ? 20 : null
          "
        />
      }
    </div>
    <oc-progress
      [name]="'ui-catalog.progress' | t"
      [status]="'ui-catalog.' + mode() | t"
      [cancelLabel]="mode() === 'uploading' ? ('common.cancel' | t) : ''"
      [retryLabel]="mode() === 'uploading' ? '' : ('ui-catalog.rerun' | t)"
      (retry)="mode.set('uploading')"
      (cancelled)="mode.set('cancelled')"
    />
  </div>`,
})
export class TransferSamples {
  protected readonly files = signal<readonly string[]>([]);
  protected readonly mode = signal<'failed' | 'uploading' | 'cancelled'>('failed');
  protected readonly states = [
    'selected',
    'validating',
    'initializing',
    'uploading',
    'paused',
    'processing',
    'duplicate',
    'ready',
    'failed',
    'cancelled',
    'denied',
  ];
  protected select(files: readonly File[]) {
    this.files.set(files.map((file) => file.name));
  }
  protected remove(index: number) {
    this.files.update((names) => names.filter((_, n) => index !== n));
  }
}

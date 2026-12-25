import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { DataTable, Pager, type Sorting, type TableRow } from '@shared/ui/navigation';

@Component({
  selector: 'oc-job-table',
  imports: [DataTable, Pager, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="oc-stack">
    <oc-table
      [caption]="'ui-catalog.jobs' | t"
      [columns]="columns()"
      [rows]="rows().slice(offset(), offset() + size())"
      [sort]="sort()"
      (sorted)="sort.set($event); offset.set(0)"
    />
    <oc-pager
      [label]="'common.page' | t"
      [current]="'ui-catalog.page' | t: { number: offset() / 2 + 1 }"
      [previousLabel]="'common.previous' | t"
      [nextLabel]="'common.next' | t"
      [hasPrevious]="offset() > 0"
      [hasNext]="offset() + size() < rows().length"
      (page)="change($event)"
    />
    <oc-pager
      [label]="'ui-catalog.more' | t"
      [nextLabel]="'ui-catalog.more' | t"
      [hasNext]="offset() + size() < rows().length"
      (page)="expand()"
    />
  </div>`,
})
export class JobTable {
  private readonly i18n = inject(I18n);
  protected readonly offset = signal(0);
  protected readonly size = signal(2);
  protected readonly sort = signal<Sorting>({ key: 'name', direction: 'ascending' });
  protected readonly columns = computed(() => [
    { key: 'name', label: this.i18n.t('ui-catalog.name'), sortable: true },
    { key: 'status', label: this.i18n.t('ui-catalog.status') },
  ]);
  protected readonly rows = computed<readonly TableRow[]>(() => {
    const values = ['ready', 'pending', 'processing', 'failed'].map((key, index) => ({
      id: String(index),
      cells: {
        name: this.i18n.t('ui-catalog.titleMeta', { number: index + 1 }),
        status: this.i18n.t(`ui-catalog.${key}`),
      },
    }));
    return this.sort().direction === 'ascending' ? values : values.reverse();
  });
  protected change(direction: 'previous' | 'next') {
    this.offset.update((n) => n + (direction === 'next' ? 2 : -2));
    this.size.set(2);
  }
  protected expand() {
    this.size.update((n) => n + 2);
  }
}

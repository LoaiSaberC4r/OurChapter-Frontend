import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowDown, LucideArrowUp, LucideChevronRight } from '@lucide/angular';

export interface Crumb {
  readonly path: string;
  readonly label: string;
}
@Component({
  selector: 'oc-trail',
  imports: [RouterLink, LucideChevronRight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nav [attr.aria-label]="label()" class="oc-row">
    @for (crumb of crumbs(); track crumb.path; let last = $last) {
      @if (last) {
        <bdi aria-current="page">{{ crumb.label }}</bdi>
      } @else {
        <a [routerLink]="crumb.path"
          ><bdi>{{ crumb.label }}</bdi></a
        ><svg lucideChevronRight [size]="16" class="oc-direction" aria-hidden="true"></svg>
      }
    }
  </nav>`,
})
export class Trail {
  readonly label = input.required<string>();
  readonly crumbs = input.required<readonly Crumb[]>();
}

@Component({
  selector: 'oc-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nav class="oc-row" [attr.aria-label]="label()">
    @if (previousLabel()) {
      <button
        type="button"
        class="oc-btn secondary"
        [disabled]="!hasPrevious() || busy()"
        (click)="page.emit('previous')"
      >
        {{ previousLabel() }}
      </button>
    }
    @if (current()) {
      <bdi aria-current="page">{{ current() }}</bdi>
    }
    <button
      type="button"
      class="oc-btn secondary"
      [disabled]="!hasNext() || busy()"
      (click)="page.emit('next')"
    >
      {{ nextLabel() }}
    </button>
  </nav>`,
})
export class Pager {
  readonly label = input.required<string>();
  readonly previousLabel = input('');
  readonly nextLabel = input.required<string>();
  readonly hasPrevious = input(false);
  readonly hasNext = input(false);
  readonly busy = input(false);
  readonly current = input('');
  readonly page = output<'previous' | 'next'>();
}

export interface Column {
  readonly key: string;
  readonly label: string;
  readonly sortable?: boolean;
}
export interface TableRow {
  readonly id: string;
  readonly cells: Readonly<Record<string, string>>;
}
export interface Sorting {
  readonly key: string;
  readonly direction: 'ascending' | 'descending';
}
@Component({
  selector: 'oc-table',
  imports: [LucideArrowDown, LucideArrowUp],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section tabindex="0" [attr.aria-label]="caption()">
    <table>
      <caption>
        {{
          caption()
        }}
      </caption>
      <thead>
        <tr>
          @for (col of columns(); track col.key) {
            <th scope="col" [attr.aria-sort]="sort()?.key === col.key ? sort()?.direction : null">
              @if (col.sortable) {
                <button type="button" class="oc-btn ghost" (click)="toggle(col.key)">
                  {{ col.label }}
                  @if (sort()?.key === col.key) {
                    @if (sort()?.direction === 'ascending') {
                      <svg lucideArrowUp aria-hidden="true" [size]="16"></svg>
                    } @else {
                      <svg lucideArrowDown aria-hidden="true" [size]="16"></svg>
                    }
                  }
                </button>
              } @else {
                <span>{{ col.label }}</span>
              }
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (row of rows(); track row.id) {
          <tr>
            @for (col of columns(); track col.key) {
              <td>
                <bdi>{{ row.cells[col.key] }}</bdi>
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  </section>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    section {
      overflow-x: auto;
      max-width: 100%;
    }
    table {
      border-collapse: collapse;
      inline-size: 100%;
    }
    caption,
    th,
    td {
      text-align: start;
      padding: 0.6rem 1rem;
      border-bottom: 1px solid var(--border);
    }
    caption {
      font-weight: 600;
    }
    td {
      white-space: nowrap;
    }
    .oc-btn {
      padding-inline: 0;
    }
  `,
})
export class DataTable {
  readonly caption = input.required<string>();
  readonly columns = input.required<readonly Column[]>();
  readonly rows = input.required<readonly TableRow[]>();
  readonly sort = input<Sorting>();
  readonly sorted = output<Sorting>();
  protected toggle(key: string) {
    this.sorted.emit({
      key,
      direction:
        this.sort()?.key === key && this.sort()?.direction === 'ascending'
          ? 'descending'
          : 'ascending',
    });
  }
}

import { present } from './model';
import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { TranslatePipe } from '@core/i18n/i18n';
import { Surface } from './base';
import { Scene } from './scene';
import type { Schema, Design } from './model';
@Component({
  selector: 'oc-versions',
  imports: [RouterLink, TranslatePipe, Scene],
  template: ` <section class="bookspace stack">
    <div class="row split">
      <h1>{{ 'books.history' | t }}</h1>
      <a [routerLink]="['/app/books', id]">{{ 'books.back' | t }}</a>
    </div>
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (io.error(); as err) {
      <p role="alert">
        {{ err | t }} <button (click)="load()">{{ 'common.retry' | t }}</button>
      </p>
    }
    @if (book(); as b) {
      <div class="two">
        <div class="stack">
          @for (row of rows(); track row.number) {
            <div class="pane stack">
              <label
                ><input
                  type="checkbox"
                  [disabled]="chosen().length === 2 && !chosen().includes(+row.number)"
                  [checked]="chosen().includes(+row.number)"
                  (change)="toggle(+row.number)"
                />
                <b
                  >{{ (row.action === 'finalize' ? 'books.final' : 'books.revision') | t }}
                  {{ i.number(+row.number) }}</b
                ></label
              >
              @if (row.recorded) {
                <small>{{ i.instant(row.recorded) }}</small>
              }
              <div class="row">
                <button (click)="go('read', id, +row.number)">{{ 'books.read' | t }}</button>
                <button (click)="go('export', id, +row.number)">{{ 'books.export' | t }}</button>
                @if (!b.final && row.number !== b.version) {
                  <button [disabled]="io.busy()" (click)="restore(+row.number)">
                    {{ 'books.restore' | t }}
                  </button>
                }
              </div>
            </div>
          }
          @if (more()) {
            <button (click)="load(true)">{{ 'books.more' | t }}</button>
          }
        </div>
        <div class="stack compare">
          <button class="primary" [disabled]="chosen().length !== 2" (click)="compare()">
            {{ 'books.compare' | t }}
          </button>
          @if (designs().length) {
            <div class="two">
              @for (d of designs(); track $index) {
                <div class="stack">
                  <h3 dir="auto">{{ d.title }}</h3>
                  @if (d.pages[index()]; as p) {
                    <oc-scene [page]="p" />
                  } @else {
                    <p>{{ 'errors.unavailable' | t }}</p>
                  }
                </div>
              }
            </div>
            <div class="row">
              <button [disabled]="!index()" (click)="index.set(index() - 1)">
                {{ 'common.previous' | t }}</button>{{ i.number(index() + 1)
              }}<button [disabled]="last()" (click)="index.set(index() + 1)">
                {{ 'common.next' | t }}
              </button>
            </div>
            @for (diff of differences(); track $index) {
              <p>
                {{ 'books.' + diff.kind | t }} · {{ 'books.' + diff.change | t }}
                {{ diff.fields.join(', ') }}
              </p>
            } @empty {
              <p>{{ 'books.identical' | t }}</p>
            }
          }
        </div>
      </div>
    }
  </section>`,
  styles: `
    .compare {
      position: sticky;
      inset-block-start: 80px;
      max-block-size: 76dvh;
      overflow: auto;
    }
    @media (max-width: 767px) {
      .compare {
        grid-row: 1;
        position: static;
      }
      .compare .two {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class Versions extends Surface {
  readonly rows = signal<Schema['RevisionInfo'][]>([]);
  readonly more = signal(false);
  readonly chosen = signal<number[]>([]);
  readonly designs = signal<Design[]>([]);
  readonly differences = signal<Schema['Difference'][]>([]);
  readonly index = signal(0);
  constructor() {
    super();
    this.read(() => this.load());
  }
  override clear() {
    this.rows.set([]);
    this.designs.set([]);
    this.differences.set([]);
  }
  load(append = false) {
    const old = append ? this.rows() : [];
    this.io.read(
      this.api.request('GET /api/v1/books/{id}/revisions', {
        path: { id: this.id },
        query: { after: old[0]?.number ?? 0 },
      }),
      (v) => {
        this.rows.set([...v.reverse(), ...old]);
        this.more.set(v.length === 100);
      },
      'revisions',
      () => this.clear(),
    );
  }
  toggle(n: number) {
    this.io.cancel('compare');
    this.designs.set([]);
    this.chosen.update((c) =>
      c.includes(n) ? c.filter((x) => x !== n) : [...c, n].sort((a, b) => a - b),
    );
  }
  compare() {
    const from = present(this.chosen()[0]),
      to = present(this.chosen()[1]),
      id = this.id;
    const revision = (number: number) =>
      this.api.request('GET /api/v1/books/{id}/revisions/{number}', { path: { id, number } });
    this.io.read(
      forkJoin([
        revision(from),
        revision(to),
        this.api.request('GET /api/v1/books/{id}/versions/compare', {
          path: { id },
          query: { from, to },
        }),
      ]),
      ([a, b, d]) => {
        this.designs.set([a, b]);
        this.index.set(0);
        this.differences.set(d);
      },
      'compare',
      () => this.clear(),
    );
  }
  last() {
    return this.designs().every((d) => d.pages.length <= this.index() + 1);
  }
  restore(number: number) {
    if (!confirm(this.i.t('books.restoreConfirm', { number }))) return;
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/revisions/{number}/restore', {
        path: { id: this.id, number },
        body: { version: present(this.book()).version },
      }),
      () => this.go('studio'),
    );
  }
}

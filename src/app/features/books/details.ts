import { present } from './model';
import { Component, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@core/i18n/i18n';
import { LiveResource } from '@core/realtime/live-resource';
import { Modal } from '@shared/ui/modal';
import { Surface } from './base';
import { Cover } from './scene';
import type { Schema } from './model';
@Component({
  selector: 'oc-details',
  imports: [TranslatePipe, RouterLink, Cover, Modal],
  template: `<section class="bookspace stack details-page">
    <a class="plain" routerLink="/app/books">{{ 'books.library' | t }}</a>
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (io.error(); as err) {
      <p role="alert">
        {{ err | t }}
        <button (click)="retry() ? retry()?.() : read()">{{ 'common.retry' | t }}</button>
      </p>
    }
    @if (book(); as b) {
      <article class="pane hero-card two">
        <oc-cover [title]="b.design.title" [photo]="b.design.cover" />
        <div class="stack">
          <div class="row badges">
            <span class="badge" [class.final]="b.final">{{
              (b.final ? 'books.final' : 'books.draft') | t
            }}</span>
            @if (b.editions) {
              <span class="badge">{{
                'books.edition' | t: { number: i.number(+b.editions) }
              }}</span>
            }
          </div>
          <h1 dir="auto">{{ b.design.title }}</h1>
          <small
            >{{ 'books.pages' | t: { count: b.design.pages.length } }} ·
            {{ 'books.chapters' | t: { count: b.design.binding?.chapters?.length ?? 0 } }} ·
            {{ 'books.' + (b.design.size || 'A4') | t }}
            @if (b.design.size !== 'square') {
              · {{ (b.design.landscape ? 'books.landscape' : 'books.portrait') | t }}
            }
          </small>
          @if (b.design.description) {
            <p dir="auto">{{ b.design.description }}</p>
          }
          <div class="actions">
            @if (b.final) {
              <button class="primary" [disabled]="io.busy()" (click)="reopen()">
                {{ 'books.reopen' | t }}
              </button>
            } @else {
              <a class="primary" [routerLink]="['studio']">{{ 'books.continue' | t }}</a>
            }
            <a [routerLink]="['read']">{{ 'books.read' | t }}</a>
            <a [routerLink]="['versions']">{{ 'books.history' | t }}</a>
            <a [routerLink]="['export']">{{ 'books.export' | t }}</a>
            <button (click)="copy()" [disabled]="io.busy()">{{ 'books.copy' | t }}</button>
            <button class="risk" (click)="remove.open()" [disabled]="io.busy()">
              {{ 'books.deleteBook' | t }}
            </button>
          </div>
        </div>
      </article>
      <section class="pane stack activity-card">
        <h2>{{ 'books.activity' | t }}</h2>
        @for (item of activities(); track item.id) {
          <div class="row split activity-row">
            <span>{{ 'books.' + activityKey(item.action) | t }}</span>
            <small>{{ i.instant(item.at) }}</small>
          </div>
        } @empty {
          <small>{{ 'books.noActivity' | t }}</small>
        }
      </section>
      <oc-modal
        #remove
        [heading]="'books.deleteBook' | t"
        [danger]="true"
        [closeLabel]="'books.cancel' | t"
        [confirmLabel]="'books.deleteBook' | t"
        (confirmed)="drop()"
        >{{ 'books.recovery' | t }}</oc-modal
      >
    }
  </section>`,
  styles: `
    .details-page {
      max-inline-size: 1020px;
      margin-inline: auto;
    }
    .hero-card {
      align-items: center;
      grid-template-columns: minmax(160px, 240px) minmax(0, 1fr);
    }
    .hero-card oc-cover {
      max-inline-size: 220px;
      margin: auto;
    }
    @media (max-width: 767px) {
      .hero-card {
        grid-template-columns: minmax(0, 1fr);
      }
      .hero-card oc-cover {
        max-inline-size: 165px;
      }
    }
    .badges {
      gap: 8px;
    }
    .badge {
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 700;
      background: var(--bk-tint);
      color: var(--bk-primary);
    }
    .badge.final {
      background: var(--bk-success-bg);
      color: var(--bk-success);
    }
    .actions {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
    }
    .activity-row {
      padding-block: 8px;
      border-block-end: 1px solid var(--bk-line);
    }
    .activity-row:last-child {
      border-block-end: 0;
    }
  `,
})
export class Details extends Surface {
  private live = inject(LiveResource);
  readonly activities = signal<Schema['AuditView'][]>([]);
  constructor() {
    super();
    effect(() => {
      this.live.revision();
      untracked(() => {
        if (!this.io.busy()) {
          this.read(() => this.loadActivities());
        }
      });
    });
  }
  override clear() {
    this.activities.set([]);
  }
  loadActivities() {
    this.io.read(
      this.api.request('GET /api/v1/books/{id}/activities', { path: { id: this.id } }),
      (rows) => this.activities.set(rows.slice(0, 12)),
      'activities',
      () => this.activities.set([]),
    );
  }
  activityKey(action: string): string {
    if (action.endsWith('.created')) return 'created';
    if (action.endsWith('.deleted')) return 'deleteBook';
    if (action.endsWith('.restored')) return 'restore';
    return 'modified';
  }
  reopen() {
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/reopen', {
        path: { id: this.id },
        body: { version: present(this.book()).version },
      }),
      () => this.go('studio'),
    );
  }
  copy() {
    this.send(
      this.commands.prepare('POST /api/v1/books/{id}/duplicate', {
        path: { id: this.id },
        query: {},
      }),
      (x) => this.go('studio', x.id),
    );
  }
  drop() {
    this.io.write(
      this.api.request('POST /api/v1/deleted', {
        body: { kind: 'book', target: this.id, version: present(this.book()).version },
      }),
      () => void this.router.navigate(['/app/books']),
    );
  }
}

import { present } from './model';
import { Component, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@core/i18n/i18n';
import { LiveResource } from '@core/realtime/live-resource';
import { Modal } from '@shared/ui/modal';
import { Surface } from './base';
import { Cover } from './scene';
@Component({
  selector: 'oc-details',
  imports: [TranslatePipe, RouterLink, Cover, Modal],
  template: `<section class="bookspace stack">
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
      <article class="pane two">
        <oc-cover [title]="b.design.title" [photo]="b.design.cover" />
        <div class="stack">
          <h1 dir="auto">{{ b.design.title }}</h1>
          <small
            >{{ (b.final ? 'books.final' : 'books.draft') | t }} ·
            {{ 'books.pages' | t: { count: b.design.pages.length } }} ·
            {{ 'books.chapters' | t: { count: b.design.binding?.chapters?.length ?? 0 } }}</small
          >
          @if (b.design.description) {
            <p dir="auto">{{ b.design.description }}</p>
          }
          @if (b.final) {
            <button class="primary" [disabled]="io.busy()" (click)="reopen()">
              {{ 'books.reopen' | t }}
            </button>
          } @else {
            <a class="primary" [routerLink]="['studio']">{{ 'books.continue' | t }}</a>
          }
          <a [routerLink]="['read']">{{ 'books.read' | t }}</a><a [routerLink]="['versions']">{{
            'books.history' | t
          }}</a>
          <a [routerLink]="['export']">{{ 'books.export' | t }}</a>
          <button (click)="copy()" [disabled]="io.busy()">{{ 'books.copy' | t }}</button>
          <button class="risk" (click)="remove.open()" [disabled]="io.busy()">
            {{ 'books.deleteBook' | t }}
          </button>
        </div>
      </article>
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
    section {
      max-inline-size: 960px;
      margin-inline: auto;
    }
    .two {
      align-items: center;
    }
  `,
})
export class Details extends Surface {
  private live = inject(LiveResource);
  constructor() {
    super();
    effect(() => {
      this.live.revision();
      untracked(() => {
        if (!this.io.busy()) this.read();
      });
    });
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

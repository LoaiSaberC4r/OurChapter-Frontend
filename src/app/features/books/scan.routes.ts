import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { ScanReturn } from '@core/auth/scan-return';
import { TranslatePipe } from '@core/i18n/i18n';
import { validateExternalMediaUrl } from '@domains/media/index';
import { Surface } from './base';
import { Player } from './player';
import { Scene } from './scene';
import type { Schema } from './model';
@Component({
  selector: 'oc-scan',
  imports: [TranslatePipe, RouterLink, Player, Scene],
  template: ` <main class="bookspace stack pane scan-card">
    @if (!session.accessToken()) {
      <span class="lock-pill">{{ 'books.private' | t }}</span>
      <button class="primary" (click)="login()">{{ 'books.login' | t }}</button>
    } @else if (target(); as t) {
      <h1 class="private-pill">{{ 'books.private' | t }}</h1>
      @switch (t.kind) {
        @case ('media') {
          <div class="scan-media stack">
            <oc-player [id]="t.id" [kind]="kind()" />
          </div>
        }
        @case ('book') {
          @if (preview(); as cover) {
            <oc-scene [page]="cover.page" [printing]="true" [codes]="false" />
            <h2 dir="auto">{{ cover.title }}</h2>
          }
          <a class="primary" [routerLink]="['/app/books', t.id, 'read']">{{ 'books.read' | t }}</a>
        }
        @case ('memory') {
          <a class="primary" [routerLink]="['/app/memories', t.id]">{{ 'books.memory' | t }}</a>
        }
        @case ('external') {
          @if (url(); as u) {
            <a class="primary" [href]="u.href" target="_blank" rel="noopener noreferrer"
              >{{ 'books.external' | t }} · {{ u.hostname }}</a
            >
          }
        }
        @case ('category') {
          <a class="primary" routerLink="/app/memories" [info]="{ scanCategory: t.id }">{{
            'books.qrCategory' | t
          }}</a>
        }
        @case ('gallery') {
          <a class="primary" routerLink="/app/memories" [info]="{ scanGallery: true }">{{
            'books.gallery' | t
          }}</a>
        }
      }
    } @else {
      <p role="status">{{ (io.loading() ? 'common.loading' : 'errors.unavailable') | t }}</p>
    }
  </main>`,
  styles: `
    .scan-card {
      inline-size: min(440px, 92vi);
      margin: 6dvh auto;
      text-align: center;
      padding: 28px 24px;
      border: 1px solid var(--bk-line);
      background: var(--bk-panel);
      border-radius: 20px;
      box-shadow: 0 12px 32px #30231c1a;
    }
    .private-pill,
    .lock-pill {
      font-family: inherit;
      font-size: 14px;
      font-weight: 700;
      justify-self: center;
      padding: 6px 16px;
      border-radius: 40px;
      background: var(--bk-success-bg);
      color: var(--bk-success);
    }
    .lock-pill {
      background: var(--bk-tint);
      color: var(--bk-primary);
    }
    oc-scene {
      inline-size: min(80%, 240px);
      margin: 8px auto;
      border: 6px solid var(--bk-paper);
      box-shadow: 0 8px 18px #30231c26;
    }
  `,
})
export class ScanPage extends Surface {
  readonly session = inject(SessionCoordinator);
  readonly resume = inject(ScanReturn);
  readonly target = signal<Schema['TargetInfo'] | null>(null);
  readonly url = signal<URL | null>(null);
  readonly kind = signal('audio');
  readonly preview = signal<{ title: string; page: Schema['Canvas'] } | null>(null);
  constructor() {
    super();
    if (this.session.accessToken() && this.resume.valid(this.id)) void this.resolve();
  }
  login() {
    if (this.resume.save(this.id)) void this.router.navigate(['/auth/login'], { replaceUrl: true });
  }
  override clear() {
    this.target.set(null);
    this.url.set(null);
    this.preview.set(null);
  }
  async resolve() {
    if (!(await this.session.revalidate()) || this.inactive()) return;
    this.io.read(this.api.request('GET /api/v1/qr/{id}', { path: { id: this.id } }), (t) => {
      if (!['book', 'media', 'external', 'category', 'memory', 'gallery'].includes(t.kind)) return;
      if (t.kind === 'external') {
        const href = validateExternalMediaUrl(t.destination ?? '').normalizedUrl;
        if (!href) return;
        this.url.set(new URL(href));
      }
      if (t.kind === 'book') {
        const id = t.id;
        this.io.read(
          this.api.request('GET /api/v1/books/{id}/manifest', {
            path: { id },
            query: { revision: 0 },
          }),
          (m) => {
            if (m.id !== id) return;
            const page = m.pages[0]?.id;
            if (!page) return;
            this.io.read(
              this.api.request('GET /api/v1/books/{id}/pages/{page}', {
                path: { id, page },
                query: { revision: m.version },
              }),
              (p) => {
                if (p.id !== page) return;
                this.preview.set({ title: m.title, page: p });
                this.target.set(t);
              },
              'page',
            );
          },
          'manifest',
        );
        return;
      }
      if (t.kind === 'media') {
        this.io.read(
          this.media.metadata(t.id),
          (m) => {
            if (m.id !== t.id) return;
            this.kind.set(
              m.mime.startsWith('video/')
                ? 'video'
                : m.mime.startsWith('image/')
                  ? 'photo'
                  : 'audio',
            );
            this.target.set(t);
          },
          'meta',
        );
      } else this.target.set(t);
    });
  }
}

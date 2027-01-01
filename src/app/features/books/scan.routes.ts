import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ScanReturn } from '@core/auth/scan-return';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';
import { validateExternalMediaUrl } from '@domains/media/index';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { Surface } from './base';
import { BookWorldEmblem } from './book-world-emblem';
import type { Schema } from './model';
import { Player } from './player';
import { Scene } from './scene';

@Component({
  selector: 'oc-scan',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, RouterLink, Player, Scene, ScrollAwaken, LivingText, BookWorldEmblem],
  template: ` <div class="scan-stage">
    <main class="bookspace stack pane scan-card" ocScrollAwaken data-testid="qr-scan-page">
      <div class="emblem-center">
        <oc-book-world-emblem kind="scan" [active]="io.loading()" />
      </div>
      @if (!session.accessToken()) {
        <span class="lock-pill">{{ 'books.private' | t }}</span>
        <oc-living-text
          class="scan-whisper"
          variant="handwritten"
          reveal="ink"
          [durationMs]="1500"
          [text]="'books.scanWhisper' | t"
        />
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
              <oc-living-text
                tag="h2"
                variant="display"
                reveal="curtain"
                [delayMs]="120"
                [durationMs]="1300"
                [text]="cover.title"
              />
            }
            <a class="primary" [routerLink]="['/app/books', t.id, 'read']">{{
              'books.read' | t
            }}</a>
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
    </main>
  </div>`,
  styles: `
    .scan-stage {
      min-block-size: 100dvh;
      display: grid;
      place-items: center;
      padding: clamp(0.75rem, 3vw, 1.5rem);
      overflow-x: clip;
      background:
        radial-gradient(640px 360px at 78% 12%, rgba(124, 58, 237, 0.34), transparent 66%),
        radial-gradient(520px 300px at 18% 85%, rgba(253, 230, 138, 0.14), transparent 68%),
        linear-gradient(180deg, #0c091e 0%, #140f32 55%, #0a0819 100%);
    }
    .scan-card {
      inline-size: min(460px, 100%);
      box-sizing: border-box;
      text-align: center;
      padding: clamp(20px, 5vw, 32px) clamp(16px, 5vw, 26px);
      border-radius: 22px;
      border: 1px solid rgba(253, 230, 138, 0.36);
      box-shadow: 0 28px 60px -22px rgba(3, 1, 16, 0.94);
    }
    .emblem-center {
      display: grid;
      place-items: center;
    }
    .scan-whisper {
      color: #fde68a;
      font-size: 1.05rem;
    }
    .private-pill,
    .lock-pill {
      font-family: inherit;
      font-size: 14px;
      font-weight: 700;
      justify-self: center;
      padding: 6px 18px;
      border-radius: 40px;
      background: var(--bk-success-bg);
      border: 1px solid rgba(110, 231, 183, 0.45);
      color: var(--bk-success);
    }
    .lock-pill {
      background: var(--bk-tint);
      border-color: rgba(253, 230, 138, 0.4);
      color: #fde68a;
    }
    oc-scene {
      inline-size: min(80%, 240px);
      margin: 8px auto;
      border: 6px solid var(--bk-paper);
      box-shadow: 0 14px 32px rgba(3, 1, 16, 0.72);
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

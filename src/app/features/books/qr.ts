import { CategoriesDomain, type CategoryModel } from '@domains/categories/index';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@core/i18n/i18n';
import { SessionCoordinator } from '@core/auth/session';
import { MemoriesDomain, type MemoryCardModel } from '@domains/memories/index';
import { validateExternalMediaUrl } from '@domains/media/index';
import { MediaPickerDialogComponent } from '@features/media/index';
import { Surface } from './base';
import { Picture } from './scene';
import { present, element, type Canvas, type Item, type Schema } from './model';
@Component({
  selector: 'oc-qr-designer',
  imports: [TranslatePipe, FormsModule, Picture, MediaPickerDialogComponent],
  template: ` <div class="bookspace qr-designer">
    <div class="stack qr-controls">
      @if (io.error(); as err) {
        <p role="alert">{{ err | t }}</p>
      }
      <div class="row qr-kinds">
        @for (
          k of ['audio', 'video', 'memory', 'gallery', 'qrCategory', 'book', 'external'];
          track k
        ) {
          <button
            [attr.aria-pressed]="kind() === (k === 'qrCategory' ? 'category' : k)"
            (click)="choose(k)"
          >
            {{ 'books.' + k | t }}
          </button>
        }
      </div>
      @switch (kind()) {
        @case ('external') {
          <label
            >{{ 'books.external' | t
            }}<input type="url" [ngModel]="target()" (ngModelChange)="setTarget($event)"
          /></label>
        }
        @case ('memory') {
          <select
            [attr.aria-label]="'books.memory' | t"
            [ngModel]="target()"
            (ngModelChange)="setTarget($event)"
          >
            <option value="">{{ 'books.select' | t }}</option>
            @for (m of memories(); track m.id) {
              <option [value]="m.id">{{ m.title }}</option>
            }
          </select>
        }
        @case ('book') {
          <select
            [attr.aria-label]="'books.book' | t"
            [ngModel]="target()"
            (ngModelChange)="setTarget($event)"
          >
            <option value="">{{ 'books.select' | t }}</option>
            @for (b of choices(); track b.id) {
              <option [value]="b.id">{{ b.title }}</option>
            }
          </select>
        }
        @case ('media') {
          <p>{{ 'books.media' | t }}</p>
        }
        @case ('category') {
          <select
            [attr.aria-label]="'books.qrCategory' | t"
            [ngModel]="target()"
            (ngModelChange)="setTarget($event)"
          >
            <option value="">{{ 'books.select' | t }}</option>
            @for (c of categories(); track c.id) {
              <option [value]="c.id">{{ c.name }}</option>
            }
          </select>
        }
        @case ('gallery') {
          <p>{{ 'books.gallery' | t }}</p>
        }
        @default {
          <button (click)="picker.open()">
            {{ (target() ? 'books.replace' : 'books.select') | t }}
          </button>
        }
      }
      <div class="row qr-swatches">
        @for (c of colors; track c) {
          <button
            class="swatch-btn"
            [style.background-color]="c"
            [style.color]="'white'"
            [attr.aria-label]="c"
            [attr.aria-pressed]="c === color()"
            (click)="color.set(c); setTarget(target())"
          >
            {{ c === color() ? '✓' : ' ' }}
          </button>
        }
      </div>
      @if (!existing()) {
        <label
          >{{ 'books.mm' | t }} {{ i.number(mm())
          }}<input type="range" min="25" max="80" [(ngModel)]="mm"
        /></label>
        <label>{{ 'books.caption' | t }}<input type="text" [(ngModel)]="caption" /></label>
        <label><input type="checkbox" [(ngModel)]="print" />{{ 'books.print' | t }}</label>
      }
      @if (existing()) {
        <p>{{ 'books.qrUsage' | t: { count: i.number(uses()) } }}</p>
        @if (impact(); as imp) {
          <p class="qr-impact">
            {{
              'books.qrImpact'
                | t
                  : {
                      books: i.number(imp.books),
                      revisions: i.number(imp.revisions),
                      drafts: i.number(imp.drafts),
                    }
            }}
          </p>
        }
        <p>{{ 'books.retargetHint' | t }}</p>
        <div class="row">
          <button [disabled]="!version() || io.busy()" (click)="test()">
            {{ 'books.test' | t }}
          </button>
          <button [disabled]="!ref() || io.busy() || !version()" (click)="modify()">
            {{ 'books.retarget' | t }}
          </button>
          <button class="risk" [disabled]="io.busy() || !version()" (click)="revoke()">
            {{ 'books.revoke' | t }}
          </button>
        </div>
      } @else {
        <div class="row">
          @if (code()) {
            <button (click)="test()">{{ 'books.test' | t }}</button>
            <button class="primary" (click)="place()">{{ 'books.insert' | t }}</button>
          } @else {
            <button class="primary" [disabled]="!ref() || io.busy()" (click)="generate()">
              {{ 'books.generateCode' | t }}
            </button>
          }
        </div>
      }
      @if (mismatch()) {
        <p role="alert">{{ 'books.qrMismatch' | t }}</p>
      }
      @if (valid()) {
        <p class="good">{{ 'books.verified' | t }}</p>
      }
    </div>
    <div class="pane stack qr-preview-col">
      <div class="qr-stage" [style.--qr-ink]="color()">
        @if (existing() || code()) {
          <oc-private-image
            class="qr-bitmap"
            [style.inline-size.px]="previewPx()"
            [id]="existing() || code()"
            [qr]="true"
            fit="contain"
          />
        } @else {
          <!-- Clearly non-resolving decorative draft grid: zero server QR codes persisted while adjusting sliders/colors. -->
          <svg
            class="qr-draft-svg"
            [style.inline-size.px]="previewPx()"
            viewBox="0 0 25 25"
            aria-hidden="true"
          >
            <rect width="25" height="25" fill="#ffffff" />
            <rect x="2" y="2" width="7" height="7" [attr.fill]="color()" />
            <rect x="3" y="3" width="5" height="5" fill="#ffffff" />
            <rect x="4" y="4" width="3" height="3" [attr.fill]="color()" />
            <rect x="16" y="2" width="7" height="7" [attr.fill]="color()" />
            <rect x="17" y="3" width="5" height="5" fill="#ffffff" />
            <rect x="18" y="4" width="3" height="3" [attr.fill]="color()" />
            <rect x="2" y="16" width="7" height="7" [attr.fill]="color()" />
            <rect x="3" y="17" width="5" height="5" fill="#ffffff" />
            <rect x="4" y="18" width="3" height="3" [attr.fill]="color()" />
            <rect x="11" y="11" width="3" height="3" [attr.fill]="color()" opacity="0.65" />
            <rect x="15" y="11" width="2" height="2" [attr.fill]="color()" opacity="0.45" />
            <rect x="11" y="15" width="2" height="2" [attr.fill]="color()" opacity="0.45" />
            <rect x="16" y="16" width="5" height="5" [attr.fill]="color()" opacity="0.25" />
          </svg>
          <small>{{ 'books.qrDraftPreview' | t }}</small>
        }
        @if (caption()) {
          <p class="qr-caption" dir="auto">{{ caption() }}</p>
        }
      </div>
    </div>
    <oc-media-picker-dialog
      #picker
      [allowedTypes]="kind() === 'audio' ? ['audio', 'voice'] : ['video']"
      (confirmed)="setTarget($event[0]?.id ?? '')"
    />
  </div>`,
  styles: `
    .qr-designer {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(220px, 0.85fr);
      gap: 20px;
      align-items: start;
    }
    .qr-preview-col {
      background: var(--bk-stage);
      place-items: center;
      text-align: center;
    }
    .qr-stage {
      display: grid;
      place-items: center;
      gap: 10px;
      padding: 16px;
      background: #ffffff;
      color: #181436;
      border-radius: 12px;
      border: 1px solid var(--bk-line);
      inline-size: 100%;
    }
    .qr-stage small {
      color: #47416a;
    }
    .qr-bitmap,
    .qr-draft-svg {
      aspect-ratio: 1;
      max-inline-size: 210px;
      display: block;
    }
    .swatch-btn {
      inline-size: 44px;
      block-size: 44px;
      border-radius: 50%;
      padding: 0;
    }
    .qr-impact {
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--bk-warning-bg);
      color: var(--bk-warning);
      font-size: 14px;
    }
    .qr-caption {
      margin: 0;
      font-weight: 600;
      font-size: 14px;
    }
    @media (max-width: 767px) {
      .qr-designer {
        grid-template-columns: minmax(0, 1fr);
      }
      .qr-preview-col {
        grid-row: 1;
      }
    }
  `,
})
export class QrDesigner extends Surface {
  readonly page = input.required<Canvas>();
  readonly bookId = input.required<string>();
  readonly size = input.required<string>();
  readonly landscape = input(false);
  readonly existing = input<string | null>(null);
  readonly created = output<Item>();
  readonly uses = input(0);
  readonly finished = output<{ id: string; revoked: boolean }>();
  private readonly categoryApi = inject(CategoriesDomain);
  readonly categories = signal<readonly CategoryModel[]>([]);
  readonly mismatch = signal(false);
  readonly auth = inject(SessionCoordinator);
  readonly colors = ['#38231A', '#583623', '#644622', '#45462E', '#333333'];
  readonly kind = signal('book');
  readonly target = signal('');
  readonly mm = signal(35);
  readonly color = signal(present(this.colors[0]));
  readonly caption = signal('');
  readonly print = signal(true);
  readonly choices = signal<Schema['BookInfo'][]>([]);
  readonly memories = signal<MemoryCardModel[]>([]);
  readonly code = signal('');
  readonly valid = signal(false);
  readonly version = signal(0);
  readonly impact = signal<{ books: number; revisions: number; drafts: number } | null>(null);
  readonly previewPx = computed(() => Math.round(120 + ((this.mm() - 25) / 55) * 90));
  readonly ref = computed<Schema['ReferenceRequest'] | null>(() => {
    const member = this.auth.membership();
    if (!('space' in member)) return null;
    const kind = this.kind(),
      external = kind === 'external',
      destination = external ? validateExternalMediaUrl(this.target()).normalizedUrl : undefined;
    const target = external
      ? '00000000-0000-0000-0000-000000000000'
      : kind === 'gallery'
        ? member.space
        : this.target();
    if (!target || (external && !destination)) return null;
    return {
      kind: ['audio', 'video'].includes(kind) ? 'media' : kind,
      target,
      color: this.color(),
      destination,
    };
  });
  private readonly memoriesApi = inject(MemoriesDomain);
  private loadedBooks = false;
  private loadedMemories = false;
  private loadedCategories = false;
  constructor() {
    super();
    queueMicrotask(() => {
      if (!this.existing()) {
        this.target.set(this.bookId());
        this.loadForKind('book');
      } else
        this.io.read(
          this.api.request('GET /api/v1/qr/{id}', { path: { id: present(this.existing()) } }),
          (v) => {
            this.kind.set(v.kind);
            this.loadForKind(v.kind);
            this.color.set(v.color ?? present(this.colors[0]));
            this.target.set(v.kind === 'external' ? (v.destination ?? '') : v.id);
            this.version.set(+(v.version ?? 1));
            this.impact.set({
              books: Number(v.books ?? 0),
              revisions: Number(v.revisions ?? 0),
              drafts: Number(v.currentDraftBooks ?? 0),
            });
            if (v.kind === 'media') {
              this.io.read(
                this.media.metadata(v.id),
                (m) => {
                  if (this.kind() !== 'media' || this.target() !== v.id || m.id !== v.id) return;
                  this.kind.set(
                    m.mime.startsWith('video/')
                      ? 'video'
                      : m.mime.startsWith('audio/')
                        ? 'audio'
                        : 'media',
                  );
                },
                'kind',
              );
            }
          },
        );
    });
  }
  private loadForKind(kind: string) {
    if (kind === 'book' && !this.loadedBooks) {
      this.loadedBooks = true;
      this.io.read(this.api.request('GET /api/v1/books', {}), (b) => this.choices.set(b), 'books');
    } else if (kind === 'memory' && !this.loadedMemories) {
      this.loadedMemories = true;
      this.io.read(this.memoriesApi.list(), (p) => this.memories.set(p.items), 'memories');
    } else if (kind === 'category' && !this.loadedCategories) {
      this.loadedCategories = true;
      this.io.read(
        this.categoryApi.list(),
        (rows) => this.categories.set(rows.filter((c) => !c.hidden)),
        'categories',
      );
    }
  }
  choose(label: string) {
    const kind = label === 'qrCategory' ? 'category' : label;
    if (this.kind() === kind) return;
    this.kind.set(kind);
    this.setTarget('');
    this.loadForKind(kind);
  }
  override clear() {
    this.loadedBooks = false;
    this.loadedMemories = false;
    this.loadedCategories = false;
    this.categories.set([]);
    this.mismatch.set(false);
    this.impact.set(null);
    this.target.set('');
    this.code.set('');
    this.caption.set('');
    this.valid.set(false);
    this.version.set(0);
    this.choices.set([]);
    this.memories.set([]);
  }
  setTarget(value: string) {
    this.io.cancel('scan');
    this.mismatch.set(false);
    this.target.set(value);
    this.valid.set(false);
    this.code.set('');
  }
  generate() {
    const submitted = present(this.ref());
    this.io.write(this.api.request('POST /api/v1/qr', { body: submitted }), (v) => {
      if (this.ref() !== submitted) return;
      this.code.set(v.id);
      this.valid.set(false);
    });
  }
  test() {
    this.mismatch.set(false);
    this.valid.set(false);
    this.io.read(
      this.api.request('GET /api/v1/qr/{id}', { path: { id: this.existing() || this.code() } }),
      (v) => {
        const ref = this.ref();
        const matches =
          !!ref &&
          v.id === ref.target &&
          v.kind === ref.kind &&
          (v.destination ?? null) === (ref.destination ?? null) &&
          (v.color ?? present(this.colors[0])).toLowerCase() === ref.color?.toLowerCase() &&
          (!this.existing() || Number(v.version) === this.version());
        this.valid.set(matches);
        this.mismatch.set(!matches);
      },
      'scan',
    );
  }
  async modify() {
    const ok = await this.dialog.confirm({
      title: this.i.t('books.retarget'),
      message: this.i.t('books.retargetHint'),
      confirmLabel: this.i.t('books.retarget'),
    });
    if (ok && !this.inactive() && this.existing() && this.ref())
      this.io.write(
        this.api.request('PUT /api/v1/qr/{id}', {
          path: { id: present(this.existing()) },
          body: { version: this.version(), reference: present(this.ref()) },
        }),
        () => this.finished.emit({ id: present(this.existing()), revoked: false }),
      );
  }
  async revoke() {
    const ok = await this.dialog.confirm({
      title: this.i.t('books.revoke'),
      message: this.i.t('books.revokeHint'),
      confirmLabel: this.i.t('books.revoke'),
      danger: true,
    });
    if (ok && !this.inactive() && this.existing())
      this.io.write(
        this.api.request('DELETE /api/v1/qr/{id}', { path: { id: present(this.existing()) } }),
        () => this.finished.emit({ id: present(this.existing()), revoked: true }),
      );
  }
  place() {
    const p = this.page(),
      [w, h] =
        this.size() === 'square'
          ? ([210, 210] as const)
          : this.size() === 'A5'
            ? ([148, 210] as const)
            : ([210, 297] as const);
    const length =
      this.mm() /
      Math.min((this.landscape() ? h : w) / +p.width, (this.landscape() ? w : h) / +p.height);
    this.created.emit({
      ...element('qr', p),
      width: length,
      height: length,
      x: (+p.width - length) / 2,
      y: (+p.height - length) / 2,
      qr: this.code(),
      text: this.caption(),
      print: this.print(),
    });
  }
}

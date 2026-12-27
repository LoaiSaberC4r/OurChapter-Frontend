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
  template: ` <div class="bookspace stack">
    @if (io.error(); as err) {
      <p role="alert">{{ err | t }}</p>
    }
    <div class="row">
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
    <div class="row">
      @for (c of colors; track c) {
        <button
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
        >{{ 'books.mm' | t }} {{ mm() }}<input type="range" min="25" max="80" [(ngModel)]="mm"
      /></label>
      <label>{{ 'books.caption' | t }}<input type="text" [(ngModel)]="caption" /></label>
      <label><input type="checkbox" [(ngModel)]="print" />{{ 'books.print' | t }}</label>
    }
    @if (existing()) {
      <p>{{ 'books.qrUsage' | t: { count: i.number(uses()) } }}</p>
      <p>{{ 'books.retargetHint' | t }}</p>
      <button [disabled]="!version() || io.busy()" (click)="test()">{{ 'books.test' | t }}</button>
      <button [disabled]="!ref() || io.busy() || !version()" (click)="modify()">
        {{ 'books.retarget' | t }}
      </button>
      <button class="risk" [disabled]="io.busy() || !version()" (click)="revoke()">
        {{ 'books.revoke' | t }}
      </button>
    } @else {
      @if (code()) {
        <oc-private-image
          style="inline-size:180px;aspect-ratio:1;margin:auto"
          [id]="code()"
          [qr]="true"
        />
        <button (click)="test()">{{ 'books.test' | t }}</button>
        <button class="primary" (click)="place()">{{ 'books.insert' | t }}</button>
      } @else {
        <button [disabled]="!ref() || io.busy()" (click)="generate()">
          {{ 'books.generateCode' | t }}
        </button>
      }
    }
    @if (mismatch()) {
      <p role="alert">{{ 'books.qrMismatch' | t }}</p>
    }
    @if (valid()) {
      <p class="good">{{ 'books.verified' | t }}</p>
    }
    <oc-media-picker-dialog
      #picker
      [allowedTypes]="kind() === 'audio' ? ['audio', 'voice'] : ['video']"
      (confirmed)="setTarget($event[0]?.id ?? '')"
    />
  </div>`,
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
  constructor() {
    super();
    this.io.read(inject(MemoriesDomain).list(), (p) => this.memories.set(p.items), 'memories');
    this.io.read(this.api.request('GET /api/v1/books', {}), (b) => this.choices.set(b), 'books');
    queueMicrotask(() => {
      if (!this.existing()) this.target.set(this.bookId());
      else
        this.io.read(
          this.api.request('GET /api/v1/qr/{id}', { path: { id: present(this.existing()) } }),
          (v) => {
            this.kind.set(v.kind);
            if (v.kind === 'category') this.loadCategories();
            this.color.set(v.color ?? present(this.colors[0]));
            this.target.set(v.kind === 'external' ? (v.destination ?? '') : v.id);
            this.version.set(+(v.version ?? 1));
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
  private loadCategories() {
    this.io.read(
      this.categoryApi.list(),
      (rows) => this.categories.set(rows.filter((c) => !c.hidden)),
      'categories',
    );
  }
  choose(label: string) {
    const kind = label === 'qrCategory' ? 'category' : label;
    if (this.kind() === kind) return;
    this.kind.set(kind);
    this.setTarget('');
    if (kind === 'category') this.loadCategories();
  }
  override clear() {
    this.categories.set([]);
    this.mismatch.set(false);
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
  modify() {
    if (confirm(this.i.t('books.retargetHint')))
      this.io.write(
        this.api.request('PUT /api/v1/qr/{id}', {
          path: { id: present(this.existing()) },
          body: { version: this.version(), reference: present(this.ref()) },
        }),
        () => this.finished.emit({ id: present(this.existing()), revoked: false }),
      );
  }
  revoke() {
    if (confirm(this.i.t('books.revokeHint')))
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

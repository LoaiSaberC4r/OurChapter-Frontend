import { Component, inject, signal, computed, effect, untracked, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import { SessionCoordinator } from '@core/auth/session';
import { LiveResource } from '@core/realtime/live-resource';
import { PrivateRequests } from '@core/operations/private-requests';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  WorkspaceDomain,
  type MemoryCardModel,
  type BookSummaryModel,
} from '@domains/workspace/index';
import { MemoriesDomain, MemoryComposerHandoff } from '@domains/memories/index';
import { MediaDomain, type PrivateMediaHandle } from '@domains/media/index';
import { VoiceRecorderComponent } from '@features/media/index';
import type { components } from '@generated/api';
type Capsule = components['schemas']['CapsuleView'];
type Payload = components['schemas']['Payload'];

export function localTime(value: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(value);
  const v = (type: string) => parts.find((x) => x.type === type)?.value;
  return v('year') + '-' + v('month') + '-' + v('day') + 'T' + v('hour') + ':' + v('minute');
}
export function openingTime(value: string, zone: string) {
  const wall = Date.parse(value + 'Z');
  if (!Number.isFinite(wall)) return null;
  let instant = wall;
  for (let i = 0; i < 3; i++)
    instant += wall - Date.parse(localTime(new Date(instant), zone) + 'Z');
  return localTime(new Date(instant), zone) === value ? new Date(instant).toISOString() : null;
}
@Component({
  selector: 'oc-capsules',
  imports: [FormsModule, TranslatePipe, RouterLink, VoiceRecorderComponent],
  template: ` <section class="oc-journey">
    <div class="actions">
      <a routerLink="/app/capsules">{{ 'memories.capsules' | t }}</a>
      @if (!composing && partner()) {
        <a class="action accent" routerLink="/app/capsules/new">{{ 'memories.newCapsule' | t }}</a>
      }
    </div>
    @if (io.error(); as e) {
      <p role="alert">
        {{ e | t }} <button (click)="retry()">{{ 'common.retry' | t }}</button>
      </p>
    }
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (composing && ready()) {
      <h1>{{ (id ? 'memories.edit' : 'memories.newCapsule') | t }}</h1>
      @if (!partner()) {
        <p>{{ 'errors.unavailable' | t }}</p>
      } @else {
        <form
          class="sheet"
          (ngSubmit)="save()"
          (input)="dirty = true"
          [attr.inert]="io.busy() ? '' : null"
        >
          <label
            >{{ 'memories.fieldTitleLabel' | t
            }}<input required dir="auto" name="title" maxlength="200" [(ngModel)]="title"
          /></label>
          <label
            >{{ 'memories.fieldDescriptionLabel' | t
            }}<textarea
              name="description"
              dir="auto"
              maxlength="1000"
              [(ngModel)]="description"
            ></textarea>
          </label>
          <div class="flow">
            <label
              >{{ 'memories.opens' | t }} · {{ i18n.zone()
              }}<input type="datetime-local" name="opens" required [(ngModel)]="opens"
            /></label>
            <label
              >{{ 'memories.recipient' | t
              }}<select name="both" [(ngModel)]="both">
                <option [ngValue]="false">{{ 'memories.partner' | t }}</option>
                <option [ngValue]="true">{{ 'memories.both' | t }}</option>
              </select></label
            >
          </div>
          <label
            >{{ 'memories.letter' | t
            }}<textarea
              name="letter"
              rows="8"
              maxlength="50000"
              dir="auto"
              [(ngModel)]="letter"
            ></textarea>
          </label>
          <label
            >{{ 'memories.files' | t
            }}<input type="file" multiple accept="image/*,audio/*,video/*" (change)="files($event)"
          /></label>
          <oc-voice-recorder
            (activeStateChange)="recording = $event"
            (uploadRecording)="
              dirty = true;
              uploads.addFiles([$event.file], 'capsule', { voiceSeconds: $event.durationSeconds })
            "
          />
          @for (entry of uploads.entries(); track entry.key) {
            <div class="actions">
              <bdi>{{ entry.name }}</bdi>
              @if (entry.status() === 'ready') {
                <span>{{ 'memories.saved' | t }}</span>
              } @else if (entry.errorCode()) {
                <span role="alert">{{ 'errors.invalid' | t }}</span>
              } @else {
                <progress max="100" [value]="entry.percent() ?? 0"></progress>
              }
              @if (entry.canRetry()) {
                <button type="button" (click)="uploads.retry(entry.key)">
                  {{ 'common.retry' | t }}
                </button>
              }
              <button type="button" (click)="uploads.dismiss(entry.key)">
                {{ 'memories.remove' | t }}
              </button>
            </div>
          }
          @for (file of existing(); track file) {
            <button type="button" (click)="drop(file)">
              {{ 'memories.remove' | t }} ·
              {{ (file === image ? 'memories.photo' : 'memories.media') | t }}
              {{ i18n.number($index + 1) }}
            </button>
          }
          <h2>{{ 'memories.linked' | t }}</h2>
          <div class="flow">
            <div>
              @for (m of memories(); track m.id) {
                <label
                  ><input
                    type="checkbox"
                    [checked]="memoryIds.has(m.id)"
                    (change)="toggle(memoryIds, m.id)"
                  /><bdi>{{ m.title }}</bdi></label
                >
              }
              @if (memories().length === 50) {
                <button type="button" (click)="loadChoices(choiceOffset + 50)">
                  {{ 'common.next' | t }}
                </button>
              }
              @if (choiceOffset) {
                <button type="button" (click)="loadChoices(choiceOffset - 50)">
                  {{ 'common.previous' | t }}
                </button>
              }
            </div>
            <div>
              @for (b of books(); track b.id) {
                <label
                  ><input
                    type="checkbox"
                    [checked]="bookIds.has(b.id)"
                    (change)="toggle(bookIds, b.id)"
                  /><bdi>{{ b.title }}</bdi></label
                >
              }
              @if (books().length === 50) {
                <button type="button" (click)="loadBooks(bookOffset + 50)">
                  {{ 'common.next' | t }}
                </button>
              }
              @if (bookOffset) {
                <button type="button" (click)="loadBooks(bookOffset - 50)">
                  {{ 'common.previous' | t }}
                </button>
              }
            </div>
          </div>
          <button
            class="accent"
            type="submit"
            [disabled]="io.busy() || recording || !title.trim() || !opens || waiting()"
          >
            {{ 'memories.save' | t }}
          </button>
        </form>
      }
    } @else if (!composing) {
      <h1>{{ 'memories.capsules' | t }}</h1>
      <div class="flow">
        @for (c of rows(); track c.id) {
          <article class="sheet">
            <small
              >{{
                (c.available
                  ? 'memories.available'
                  : c.sealed
                    ? 'memories.sealed'
                    : 'memories.draft'
                ) | t
              }}
              · {{ 'memories.recipient' | t }}
              {{
                (c.both
                  ? 'memories.both'
                  : c.recipient === user()?.id
                    ? 'memories.you'
                    : 'memories.partner'
                ) | t
              }}</small
            >
            <h2 dir="auto">{{ c.title }}</h2>
            <p dir="auto">{{ c.description }}</p>
            <time>{{ i18n.instant(c.opens) }} · {{ remaining(c.opens) }}</time>
            @if (!id) {
              <a [routerLink]="['/app/capsules', c.id]" [queryParams]="{ offset }">{{
                'memories.details' | t
              }}</a>
            } @else {
              @if (!c.sealed && c.author === user()?.id) {
                <a [routerLink]="['/app/capsules', c.id, 'edit']" [queryParams]="{ offset }">{{
                  'memories.edit' | t
                }}</a>
                <p>{{ 'memories.sealWarning' | t }}</p>
                <button [disabled]="io.busy()" (click)="seal(c)">{{ 'memories.seal' | t }}</button>
              }
              @if ((c.available || !c.sealed) && !content()) {
                <button [disabled]="io.loading()" (click)="open(c)">
                  {{ 'memories.open' | t }}
                </button>
              }
              @if (content(); as data) {
                <p class="prose" dir="auto">{{ data.letter }}</p>
                @for (file of existing(); track file) {
                  <button (click)="loadFile(c.id, file)">
                    {{ (file === image ? 'memories.photo' : 'memories.play') | t }}
                    {{ i18n.number($index + 1) }}
                  </button>
                }
                @if (asset(); as a) {
                  @if (a.mime.startsWith('image/')) {
                    <img [src]="a.handle.url" [alt]="c.title" />
                  } @else if (a.mime.startsWith('audio/')) {
                    <audio controls [src]="a.handle.url"></audio>
                  } @else {
                    <video playsinline controls [src]="a.handle.url"></video>
                  }
                }
                @for (mid of data.memories; track mid) {
                  <a [routerLink]="['/app/memories', mid]"
                    >{{ 'memories.memory' | t }} {{ i18n.number($index + 1) }}</a
                  >
                }
                @for (bid of data.books; track bid) {
                  <button (click)="linkedBook(bid)">
                    {{ 'memories.book' | t }} {{ i18n.number($index + 1) }}
                  </button>
                }
              }
            }
          </article>
        } @empty {
          @if (!io.loading() && !io.error()) {
            <p>{{ (id ? 'errors.unavailable' : 'memories.none') | t }}</p>
          }
        }
      </div>
      @if (!id) {
        <div class="actions">
          @if (offset) {
            <button (click)="load(offset - 100)">{{ 'common.previous' | t }}</button>
          }
          @if (rows().length === 100) {
            <button (click)="load(offset + 100)">{{ 'common.next' | t }}</button>
          }
        </div>
      }
    }
  </section>`,
})
export class CapsulesPage {
  private readonly session = inject(SessionCoordinator);
  readonly user = this.session.account;
  private readonly api = inject(WorkspaceDomain);
  private readonly library = inject(MemoriesDomain);
  private readonly media = inject(MediaDomain);
  private readonly live = inject(LiveResource);
  private readonly router = inject(Router);
  readonly partner = computed(() =>
    this.session.space()?.partners.find((id) => id !== this.user()?.id),
  );
  readonly i18n = inject(I18n);
  readonly uploads = this.media.capsuleUploads();
  readonly waiting = computed(() => this.uploads.entries().some((e) => e.status() !== 'ready'));
  readonly rows = signal<Capsule[]>([]);
  readonly memories = signal<MemoryCardModel[]>([]);
  readonly books = signal<BookSummaryModel[]>([]);
  readonly content = signal<Payload | null>(null);
  readonly ready = signal(false);
  readonly now = signal(Date.now());
  readonly asset = signal<{ handle: PrivateMediaHandle; mime: string } | null>(null);
  readonly memoryIds = new Set<string>();
  readonly bookIds = new Set<string>();
  id = '';
  offset = 0;
  choiceOffset = 0;
  bookOffset = 0;
  loadBooks(offset: number) {
    this.bookOffset = offset;
    this.io.read(this.api.recentBooks(offset), (b) => this.books.set(b), 'books');
  }
  composing = false;
  recording = false;
  dirty = false;
  title = '';
  description = '';
  letter = '';
  both = false;
  opens = '';
  image = '';
  mediaIds: string[] = [];
  readonly io = new PrivateRequests(() => {
    this.reset();
    this.memories.set([]);
    this.books.set([]);
    this.uploads.dispose();
  });
  constructor() {
    const route = inject(ActivatedRoute);
    this.composing = !!route.snapshot.data['compose'];
    this.offset = Math.max(0, Number(route.snapshot.queryParamMap.get('offset')) || 0);
    route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.reset();
      this.restarted = false;
      this.id = params.get('id') ?? '';
      this.retry();
    });
    timer(30000, 30000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.now.set(Date.now());
        if (
          !this.composing &&
          this.rows().some(
            (c) =>
              c.sealed &&
              !c.available &&
              Date.parse(c.opens) <= this.now() &&
              (c.both || c.recipient === this.user()?.id),
          )
        )
          this.load(this.offset);
      });
    effect(() => {
      if (this.live.revision() && !this.composing) untracked(() => this.load(this.offset));
    });
    inject(DestroyRef).onDestroy(() => this.asset()?.handle.release());
  }
  reset() {
    this.rows.set([]);
    this.content.set(null);
    this.ready.set(false);
    this.asset()?.handle.release();
    this.asset.set(null);
    this.dirty = false;
    this.title = this.description = this.letter = this.opens = this.image = '';
    this.mediaIds = [];
    this.memoryIds.clear();
    this.bookIds.clear();
  }
  retry() {
    if (this.composing) {
      this.loadChoices(0);
      this.loadBooks(0);
      if (!this.id) {
        this.ready.set(true);
        return;
      }
      if (this.ready()) return;
    }
    this.load(this.offset);
  }
  canDeactivate() {
    return !this.dirty || confirm(this.i18n.t('memories.discard'));
  }
  remaining(date: string) {
    const diff = (Date.parse(date) - this.now()) / 60000;
    const rel = new Intl.RelativeTimeFormat(this.i18n.locale(), { numeric: 'auto' });
    return Math.abs(diff) > 1440
      ? rel.format(Math.ceil(diff / 1440), 'day')
      : rel.format(Math.ceil(diff), 'minute');
  }
  private restarted = false;
  load(offset: number) {
    this.offset = offset;
    this.io.read(
      this.api.capsules(offset),
      (list) => {
        const rows = this.id ? list.filter((c) => c.id === this.id) : list;
        this.rows.set(rows);
        const c = rows[0];
        if (this.id && !c) {
          if (list.length === 100) {
            this.load(offset + 100);
            return;
          }
          if (offset && !this.restarted) {
            this.restarted = true;
            this.load(0);
            return;
          }
          this.reset();
          this.io.error.set('errors.unavailable');
          return;
        }
        if (this.composing && c) {
          if (c.sealed || c.author !== this.user()?.id) {
            this.io.error.set('errors.unavailable');
            return;
          }
          this.title = c.title;
          this.description = c.description ?? '';
          this.opens = localTime(new Date(c.opens), this.i18n.zone());
          this.both = c.both;
          this.open(c);
        }
      },
      'main',
      () => {
        if (!this.dirty) this.reset();
      },
    );
  }
  open(c: Capsule) {
    if (c.sealed && !c.available) return;
    this.io.read(
      this.api.contents(c.id),
      (data) => {
        if (this.id !== c.id) return;
        this.content.set(data);
        this.letter = data.letter ?? '';
        this.mediaIds = [...data.media];
        this.image = data.image ?? '';
        data.memories.forEach((id) => this.memoryIds.add(id));
        data.books.forEach((id) => this.bookIds.add(id));
        this.ready.set(true);
      },
      'contents',
    );
  }
  existing() {
    return this.image ? [this.image, ...this.mediaIds] : this.mediaIds;
  }
  drop(file: string) {
    this.dirty = true;
    if (this.image === file) this.image = '';
    this.mediaIds = this.mediaIds.filter((id) => id !== file);
  }
  toggle(set: Set<string>, id: string) {
    this.dirty = true;
    if (set.has(id)) set.delete(id);
    else set.add(id);
  }
  files(event: Event) {
    const el = event.target as HTMLInputElement;
    const files = Array.from(el.files ?? []);
    if (
      files.filter((f) => f.type.startsWith('image/')).length +
        this.uploads.entries().filter((e) => e.kind === 'photo').length +
        Number(!!this.image) >
      1
    ) {
      this.io.error.set('errors.invalid');
      return;
    }
    this.dirty = true;
    void this.uploads.addFiles(files, 'capsule');
    el.value = '';
  }
  loadChoices(offset: number) {
    this.choiceOffset = offset;
    this.io.read(
      this.library.list({ offset, limit: 50 }),
      (p) => this.memories.set(p.items),
      'choices',
    );
  }
  loadFile(id: string, file: string) {
    this.asset()?.handle.release();
    this.asset.set(null);
    this.io.read(
      this.media.capsuleMedia(id, file),
      (a) => {
        if (this.id === id) this.asset.set(a);
        else a.handle.release();
      },
      'media',
    );
  }
  linkedBook(id: string) {
    const filters = this.handoff.rememberFilters({ book: id });
    void this.router.navigate(['/app/memories'], { queryParams: { view: 'book', filters } });
  }
  private readonly handoff = inject(MemoryComposerHandoff);
  seal(c: Capsule) {
    if (
      confirm(
        this.i18n.t('memories.sealWarning') +
          '\n' +
          this.i18n.instant(c.opens) +
          ' · ' +
          this.i18n.t(c.both ? 'memories.both' : 'memories.partner'),
      )
    )
      this.io.write(this.api.seal(c.id, +c.version), () => {
        this.reset();
        this.load(this.offset);
      });
  }
  save() {
    const recipient = this.partner();
    const opens = openingTime(this.opens, this.i18n.zone());
    if (!opens || !recipient || Date.parse(opens) <= Date.now() || this.waiting()) {
      this.io.error.set('errors.invalid');
      return;
    }
    const media = [...this.mediaIds];
    let image = this.image;
    for (const e of this.uploads.entries()) {
      const id = e.assetId();
      if (!id) return;
      if (e.kind === 'photo') image = id;
      else media.push(id);
    }
    const content = {
      letter: this.letter,
      image: image || null,
      media,
      memories: [...this.memoryIds],
      books: [...this.bookIds],
    };
    this.io.write(
      this.api.saveCapsule(
        {
          title: this.title,
          description: this.description,
          recipient,
          both: this.both,
          opens,
          content,
          version: this.rows()[0]?.version ?? 0,
        },
        this.id || undefined,
      ),
      (receipt) => {
        this.dirty = false;
        void this.router.navigate(['/app/capsules', receipt.id], {
          queryParams: { offset: this.offset },
        });
      },
    );
  }
}

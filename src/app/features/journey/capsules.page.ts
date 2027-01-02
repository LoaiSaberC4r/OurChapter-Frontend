import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { timer } from 'rxjs';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { LiveResource } from '@core/realtime/live-resource';
import { MediaDomain, type PrivateMediaHandle } from '@domains/media/index';
import { MemoriesDomain } from '@domains/memories/index';
import {
  WorkspaceDomain,
  type BookSummaryModel,
  type MemoryCardModel,
} from '@domains/workspace/index';
import { VoiceRecorderComponent } from '@features/media/index';
import type { components } from '@generated/api';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { DialogService } from '@shared/ui/dialog';
import { StateView, ToastService } from '@shared/ui/feedback';
import { CapsulesEmblem } from './capsules-emblem';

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
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    TranslatePipe,
    RouterLink,
    VoiceRecorderComponent,
    ScrollAwaken,
    LivingText,
    StateView,
    CapsulesEmblem,
  ],
  styleUrl: './capsules.page.scss',
  template: ` <section class="capsules-vault" data-testid="capsules-page">
    <header class="sanctuary-header" ocScrollAwaken>
      <div class="header-identity">
        <oc-capsules-emblem [kind]="composing ? 'quill' : 'vault'" [active]="io.loading()" />
        <div class="heading-group">
          <oc-living-text
            class="whisper-line"
            variant="handwritten"
            reveal="ink"
            [durationMs]="1600"
            [text]="
              (composing ? 'memories.capsulesComposeWhisper' : 'memories.capsulesWhisper') | t
            "
          />
          <oc-living-text
            tag="h1"
            class="page-title-living"
            variant="display"
            reveal="curtain"
            [delayMs]="180"
            [durationMs]="1350"
            [text]="
              (composing ? (id ? 'memories.edit' : 'memories.newCapsule') : 'memories.capsules') | t
            "
          />
          <oc-living-text
            class="lead-living"
            variant="body"
            reveal="rise"
            [delayMs]="340"
            [durationMs]="1200"
            [text]="'memories.capsulesSubtitle' | t"
          />
        </div>
      </div>

      <div class="header-actions">
        @if (composing || id) {
          <a class="oc-btn secondary glass-btn" routerLink="/app/capsules">{{
            'memories.capsules' | t
          }}</a>
        }
        @if (!composing && partner()) {
          <a class="oc-btn cta-primary" routerLink="/app/capsules/new">{{
            'memories.newCapsule' | t
          }}</a>
        }
      </div>
    </header>

    @if (io.error(); as e) {
      <div class="alert-bar" role="alert">
        <span>{{ e | t }}</span>
        <button type="button" class="oc-btn secondary glass-btn" (click)="retry()">
          {{ 'common.retry' | t }}
        </button>
      </div>
    }
    @if (io.loading()) {
      <oc-state state="loading" [label]="'common.loading' | t" />
    }

    @if (composing && ready()) {
      @if (!partner()) {
        <p class="empty-sanctuary">{{ 'errors.unavailable' | t }}</p>
      } @else {
        <section class="vault-panel" ocScrollAwaken>
          <form
            class="compose-form"
            (ngSubmit)="save()"
            (input)="dirty = true"
            [attr.inert]="io.busy() ? '' : null"
          >
            <label class="field-stack">
              <span>{{ 'memories.fieldTitleLabel' | t }}</span>
              <input
                class="twilight-input"
                required
                dir="auto"
                name="title"
                maxlength="200"
                [(ngModel)]="title"
              />
            </label>
            <label class="field-stack">
              <span>{{ 'memories.fieldDescriptionLabel' | t }}</span>
              <textarea
                class="twilight-input"
                name="description"
                dir="auto"
                maxlength="1000"
                [(ngModel)]="description"
              ></textarea>
            </label>
            <div class="form-grid">
              <label class="field-stack">
                <span>{{ 'memories.opens' | t }} · {{ i18n.zone() }}</span>
                <input
                  class="twilight-input"
                  type="datetime-local"
                  name="opens"
                  required
                  [min]="minOpenDate()"
                  [(ngModel)]="opens"
                />
              </label>
              <label class="field-stack">
                <span>{{ 'memories.recipient' | t }}</span>
                <select class="twilight-input" name="both" [(ngModel)]="both">
                  <option [ngValue]="false">{{ 'memories.partner' | t }}</option>
                  <option [ngValue]="true">{{ 'memories.both' | t }}</option>
                </select>
              </label>
            </div>
            <label class="field-stack">
              <span>{{ 'memories.letter' | t }}</span>
              <textarea
                class="twilight-input letter-area"
                name="letter"
                rows="8"
                maxlength="50000"
                dir="auto"
                [(ngModel)]="letter"
              ></textarea>
            </label>
            <label class="field-stack">
              <span>{{ 'memories.files' | t }}</span>
              <input
                class="twilight-input"
                type="file"
                multiple
                accept="image/*,audio/*,video/*"
                (change)="files($event)"
              />
            </label>
            <oc-voice-recorder
              (activeStateChange)="recording = $event"
              (uploadRecording)="
                dirty = true;
                uploads.addFiles([$event.file], 'capsule', { voiceSeconds: $event.durationSeconds })
              "
            />
            @for (entry of uploads.entries(); track entry.key) {
              <div class="upload-row">
                <bdi>{{ entry.name }}</bdi>
                @if (entry.status() === 'ready') {
                  <span>{{ 'memories.saved' | t }}</span>
                } @else if (entry.errorCode()) {
                  <span role="alert">{{ 'errors.invalid' | t }}</span>
                } @else {
                  <progress max="100" [value]="entry.percent() ?? 0"></progress>
                }
                @if (entry.canRetry()) {
                  <button
                    type="button"
                    class="oc-btn secondary glass-btn"
                    (click)="uploads.retry(entry.key)"
                  >
                    {{ 'common.retry' | t }}
                  </button>
                }
                <button
                  type="button"
                  class="oc-btn secondary glass-btn"
                  (click)="uploads.dismiss(entry.key)"
                >
                  {{ 'memories.remove' | t }}
                </button>
              </div>
            }
            @for (file of existing(); track file) {
              <button type="button" class="oc-btn secondary glass-btn" (click)="drop(file)">
                {{ 'memories.remove' | t }} ·
                {{ (file === image ? 'memories.photo' : 'memories.media') | t }}
                {{ i18n.number($index + 1) }}
              </button>
            }

            <div class="section-head">
              <oc-capsules-emblem kind="seal" />
              <oc-living-text
                tag="h2"
                class="section-title"
                variant="display"
                reveal="curtain"
                [delayMs]="100"
                [durationMs]="1300"
                [text]="'memories.linked' | t"
              />
            </div>

            <div class="form-grid">
              <div class="linked-col">
                <strong class="col-heading">{{ 'memories.viewMemories' | t }}</strong>
                @for (m of memories(); track m.id) {
                  <label class="check-item">
                    <input
                      type="checkbox"
                      [checked]="memoryIds.has(m.id)"
                      (change)="toggle(memoryIds, m.id)"
                    />
                    <bdi>{{ m.title }}</bdi>
                  </label>
                }
                <div class="action-row">
                  @if (choiceOffset) {
                    <button
                      type="button"
                      class="oc-btn secondary glass-btn"
                      (click)="loadChoices(choiceOffset - 50)"
                    >
                      {{ 'common.previous' | t }}
                    </button>
                  }
                  @if (memories().length === 50) {
                    <button
                      type="button"
                      class="oc-btn secondary glass-btn"
                      (click)="loadChoices(choiceOffset + 50)"
                    >
                      {{ 'common.next' | t }}
                    </button>
                  }
                </div>
              </div>
              <div class="linked-col">
                <strong class="col-heading">{{ 'books.navBooks' | t }}</strong>
                @for (b of books(); track b.id) {
                  <label class="check-item">
                    <input
                      type="checkbox"
                      [checked]="bookIds.has(b.id)"
                      (change)="toggle(bookIds, b.id)"
                    />
                    <bdi>{{ b.title }}</bdi>
                  </label>
                } @empty {
                  <p class="empty-sanctuary">{{ 'memories.none' | t }}</p>
                }
                <div class="action-row">
                  @if (bookOffset) {
                    <button
                      type="button"
                      class="oc-btn secondary glass-btn"
                      (click)="loadBooks(bookOffset - 50)"
                    >
                      {{ 'common.previous' | t }}
                    </button>
                  }
                  @if (books().length === 50) {
                    <button
                      type="button"
                      class="oc-btn secondary glass-btn"
                      (click)="loadBooks(bookOffset + 50)"
                    >
                      {{ 'common.next' | t }}
                    </button>
                  }
                </div>
              </div>
            </div>

            <div class="action-row">
              <button
                class="oc-btn cta-primary"
                type="submit"
                [disabled]="io.busy() || recording || !title.trim() || !opens || waiting()"
              >
                {{ 'memories.save' | t }}
              </button>
            </div>
          </form>
        </section>
      }
    } @else if (!composing) {
      <section class="vault-panel" ocScrollAwaken aria-labelledby="capsules-vault-heading">
        <div class="section-head">
          <oc-capsules-emblem kind="seal" />
          <div class="heading-group">
            <oc-living-text
              tag="h2"
              headingId="capsules-vault-heading"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'memories.capsulesVaultTitle' | t"
            />
          </div>
        </div>

        <div class="capsule-grid">
          @for (c of rows(); track c.id) {
            <article
              class="capsule-card"
              [attr.data-state]="c.available ? 'available' : c.sealed ? 'sealed' : 'draft'"
            >
              <div class="capsule-top">
                <span class="state-pill">
                  {{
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
                  }}
                </span>
                <oc-capsules-emblem [kind]="c.available ? 'unveil' : c.sealed ? 'seal' : 'quill'" />
              </div>

              <h2 dir="auto">{{ c.title }}</h2>
              @if (c.description) {
                <p class="capsule-desc" dir="auto">{{ c.description }}</p>
              }
              <time class="capsule-time"
                >{{ i18n.instant(c.opens) }} · {{ remaining(c.opens) }}</time
              >

              @if (!id) {
                <div class="action-row">
                  <a
                    class="oc-btn secondary glass-btn"
                    [routerLink]="['/app/capsules', c.id]"
                    [queryParams]="{ offset }"
                  >
                    {{ 'memories.details' | t }}
                  </a>
                </div>
              } @else {
                @if (!c.sealed && c.author === user()?.id) {
                  <p class="seal-warning">{{ 'memories.sealWarning' | t }}</p>
                  <div class="action-row">
                    <a
                      class="oc-btn secondary glass-btn"
                      [routerLink]="['/app/capsules', c.id, 'edit']"
                      [queryParams]="{ offset }"
                    >
                      {{ 'memories.edit' | t }}
                    </a>
                    <button
                      type="button"
                      class="oc-btn cta-seal"
                      [disabled]="io.busy()"
                      (click)="seal(c)"
                    >
                      {{ 'memories.seal' | t }}
                    </button>
                  </div>
                }
                @if ((c.available || !c.sealed) && !content()) {
                  <div class="action-row">
                    <button
                      type="button"
                      class="oc-btn cta-primary"
                      [disabled]="io.loading()"
                      (click)="open(c)"
                    >
                      {{ 'memories.open' | t }}
                    </button>
                  </div>
                }
                @if (content(); as data) {
                  <div class="unveiled-box" ocScrollAwaken>
                    <div class="section-head">
                      <oc-capsules-emblem kind="unveil" [active]="true" />
                      <oc-living-text
                        tag="h3"
                        class="section-title"
                        variant="display"
                        reveal="curtain"
                        [delayMs]="100"
                        [durationMs]="1300"
                        [text]="'memories.capsulesContentsTitle' | t"
                      />
                    </div>
                    <p class="prose" dir="auto">{{ data.letter }}</p>
                    <div class="action-row">
                      @for (file of existing(); track file) {
                        <button
                          type="button"
                          class="oc-btn secondary glass-btn"
                          (click)="loadFile(c.id, file)"
                        >
                          {{ (file === image ? 'memories.photo' : 'memories.play') | t }}
                          {{ i18n.number($index + 1) }}
                        </button>
                      }
                    </div>
                    @if (asset(); as a) {
                      <div class="media-stage">
                        @if (a.mime.startsWith('image/')) {
                          <img [src]="a.handle.url" [alt]="c.title" />
                        } @else if (a.mime.startsWith('audio/')) {
                          <audio controls [src]="a.handle.url"></audio>
                        } @else {
                          <video playsinline controls [src]="a.handle.url"></video>
                        }
                      </div>
                    }
                    <div class="action-row">
                      @for (mid of data.memories; track mid) {
                        <a class="oc-chip" [routerLink]="['/app/memories', mid]">
                          {{ 'memories.memory' | t }} {{ i18n.number($index + 1) }}
                        </a>
                      }
                      @for (bid of data.books; track bid) {
                        <a class="oc-chip" [routerLink]="['/app/journey/linked-book', bid]">
                          {{ 'memories.book' | t }} {{ i18n.number($index + 1) }}
                        </a>
                      }
                    </div>
                  </div>
                }
              }
            </article>
          } @empty {
            @if (!io.loading() && !io.error()) {
              <p class="empty-sanctuary">{{ (id ? 'errors.unavailable' : 'memories.none') | t }}</p>
            }
          }
        </div>

        @if (!id && (offset || rows().length === 100)) {
          <div class="action-row">
            @if (offset) {
              <button type="button" class="oc-btn secondary glass-btn" (click)="load(offset - 100)">
                {{ 'common.previous' | t }}
              </button>
            }
            @if (rows().length === 100) {
              <button type="button" class="oc-btn secondary glass-btn" (click)="load(offset + 100)">
                {{ 'common.next' | t }}
              </button>
            }
          </div>
        }
      </section>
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
  private readonly toast = inject(ToastService);
  readonly partner = computed(() =>
    this.session.space()?.partners.find((id) => id !== this.user()?.id),
  );
  readonly i18n = inject(I18n);
  readonly uploads = this.media.capsuleUploads();
  readonly waiting = computed(() => this.uploads.entries().some((e) => e.status() !== 'ready'));
  readonly rows = signal<Capsule[]>([]);
  readonly memories = signal<MemoryCardModel[]>([]);
  private readonly dialog = inject(DialogService);
  readonly books = signal<BookSummaryModel[]>([]);
  readonly content = signal<Payload | null>(null);
  readonly ready = signal(false);
  readonly now = signal(Date.now());
  readonly minOpenDate = computed(() => localTime(new Date(this.now() + 60_000), this.i18n.zone()));
  readonly asset = signal<{ handle: PrivateMediaHandle; mime: string } | null>(null);
  readonly memoryIds = new Set<string>();
  readonly bookIds = new Set<string>();
  id = '';
  offset = 0;
  choiceOffset = 0;
  bookOffset = 0;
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

  loadBooks(offset: number) {
    this.bookOffset = offset;
    this.io.read(this.api.recentBooks(offset), (b) => this.books.set(b), 'books');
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

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.dirty) return true;
    return this.dialog.confirm({
      title: this.i18n.t('memories.unsavedTitle'),
      message: this.i18n.t('memories.discard'),
      danger: true,
    });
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

  async seal(c: Capsule) {
    const ok = await this.dialog.confirm({
      title: this.i18n.t('memories.seal'),
      message:
        this.i18n.t('memories.sealWarning') +
        '\n' +
        this.i18n.instant(c.opens) +
        ' · ' +
        this.i18n.t(c.both ? 'memories.both' : 'memories.partner'),
      confirmLabel: this.i18n.t('memories.seal'),
      tone: 'wax',
    });
    if (ok)
      this.io.write(this.api.seal(c.id, +c.version), () => {
        this.toast.success(this.i18n.t('memories.sealed'), { key: 'capsule-sealed' });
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
        this.toast.success(this.i18n.t('memories.saved'), { key: 'capsule-saved' });
        void this.router.navigate(['/app/capsules', receipt.id], {
          queryParams: { offset: this.offset },
        });
      },
    );
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { LiveResource } from '@core/realtime/live-resource';
import { MediaDomain } from '@domains/media/index';
import { MemoriesDomain, MemoryComposerHandoff } from '@domains/memories/index';
import {
  WorkspaceDomain,
  type JourneyStatsModel,
  type MemoryCardModel,
} from '@domains/workspace/index';
import type { components } from '@generated/api';
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
import { LivingText } from '@shared/typography/living-text';
import { StateView } from '@shared/ui/feedback';
import { JourneyEmblem } from './journey-emblem';

type Place = components['schemas']['Place'];
type Mode = 'today' | 'anniversary' | 'wedding' | 'engagement' | 'special';

@Component({
  selector: 'oc-journey-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    FormsModule,
    RouterLink,
    ScrollAwaken,
    LivingText,
    StateView,
    JourneyEmblem,
  ],
  styleUrl: './journey.page.scss',
  template: ` <section class="journey-observatory" data-testid="journey-page">
    <header class="sanctuary-header" ocScrollAwaken>
      <div class="header-identity">
        <oc-journey-emblem kind="observatory" [active]="io.loading()" />
        <div class="heading-group">
          <oc-living-text
            class="whisper-line"
            variant="handwritten"
            reveal="ink"
            [durationMs]="1600"
            [text]="'memories.journeyWhisper' | t"
          />
          <oc-living-text
            tag="h1"
            class="page-title-living"
            variant="display"
            reveal="curtain"
            [delayMs]="180"
            [durationMs]="1350"
            [text]="'memories.journey' | t"
          />
          <oc-living-text
            class="lead-living"
            variant="body"
            reveal="rise"
            [delayMs]="340"
            [durationMs]="1200"
            [text]="'memories.journeySubtitle' | t"
          />
        </div>
      </div>
    </header>

    @if (stats(); as s) {
      <section class="observatory-panel" ocScrollAwaken aria-labelledby="journey-stats-heading">
        <div class="section-head">
          <oc-journey-emblem kind="milestones" />
          <div class="heading-group">
            <oc-living-text
              tag="h2"
              headingId="journey-stats-heading"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'memories.journeyStatsTitle' | t"
            />
          </div>
        </div>
        <div class="stats-constellation">
          @for (field of fields; track field) {
            @if (s[field] !== null) {
              <div class="stat-orb">
                <span class="stat-label">{{ 'workspace.stat' + labels[field] | t }}</span>
                <p class="stat-value">{{ i18n.number(+(s[field] ?? 0)) }}</p>
              </div>
            }
          }
          <div class="stat-orb">
            <span class="stat-label">{{ 'memories.places' | t }}</span>
            <a class="stat-link" routerLink="/app/journey" [queryParams]="{ mode: 'places' }">{{
              i18n.number(+s.locations)
            }}</a>
          </div>
          <div class="stat-orb">
            <span class="stat-label">{{ 'memories.date' | t }}</span>
            <p class="stat-value">{{ i18n.number(+s.specialDates) }}</p>
          </div>
        </div>
      </section>

      <section class="observatory-panel" ocScrollAwaken aria-labelledby="journey-review-heading">
        <div class="section-head">
          <oc-journey-emblem kind="chronicle" />
          <div class="heading-group">
            <oc-living-text
              tag="h2"
              headingId="journey-review-heading"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'memories.review' | t"
            />
          </div>
        </div>
        <div class="years-list">
          @for (y of years(); track y) {
            <a
              class="year-arc-row"
              routerLink="/app/journey"
              [queryParams]="{ mode: 'year', year: y }"
            >
              <b>{{ i18n.number(+y) }}</b>
              <meter
                [attr.aria-label]="y"
                [value]="+(s.byYear[y] ?? 0)"
                [max]="+s.memories"
              ></meter>
              <span class="year-count">{{ i18n.number(+(s.byYear[y] ?? 0)) }}</span>
            </a>
          } @empty {
            <p class="empty-note">{{ 'memories.none' | t }}</p>
          }
        </div>
      </section>
    }

    <section class="observatory-panel" ocScrollAwaken aria-labelledby="journey-lens-heading">
      <div class="section-head">
        <oc-journey-emblem kind="compass" />
        <div class="heading-group">
          <oc-living-text
            tag="h2"
            headingId="journey-lens-heading"
            class="section-title"
            variant="display"
            reveal="curtain"
            [delayMs]="100"
            [durationMs]="1350"
            [text]="'memories.journeyLensTitle' | t"
          />
        </div>
      </div>

      <nav class="lens-nav" [attr.aria-label]="'memories.journeyLensTitle' | t">
        @for (m of modes(); track m.key) {
          <a
            class="lens-pill"
            routerLink="/app/journey"
            [class.accent]="mode() === m.key"
            [queryParams]="{ mode: m.key }"
            >{{ 'memories.' + m.key | t }}
            @if (m.date) {
              · {{ i18n.civil(m.date) }}
            }
          </a>
        }
      </nav>

      @if (mode() === 'places' || mode() === 'map') {
        <div class="section-head">
          <oc-journey-emblem kind="atlas" [active]="mode() === 'map'" />
          <div class="heading-group">
            <oc-living-text
              tag="h3"
              class="section-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1300"
              [text]="'memories.journeyAtlasTitle' | t"
            />
          </div>
        </div>

        <div class="controls-row">
          <label class="search-label">
            <span>{{ 'memories.search' | t }}</span>
            <input
              class="twilight-input"
              type="search"
              [(ngModel)]="search"
              (keyup.enter)="load()"
            />
          </label>
          <button type="button" class="oc-btn secondary glass-btn" (click)="load()">
            {{ 'memories.search' | t }}
          </button>
        </div>

        @if (mode() === 'map') {
          <div class="zoom-strip">
            <button
              type="button"
              class="oc-btn secondary glass-btn"
              [disabled]="scale() >= 8"
              (click)="scale.set(scale() * 2)"
            >
              {{ 'memories.zoomIn' | t }}
            </button>
            <button
              type="button"
              class="oc-btn secondary glass-btn"
              [disabled]="scale() <= 1"
              (click)="scale.set(scale() / 2)"
            >
              {{ 'memories.zoomOut' | t }}
            </button>
            <output class="zoom-readout">{{ i18n.number(scale()) }}×</output>
          </div>
          <div
            dir="ltr"
            #viewport
            class="viewport"
            tabindex="0"
            role="region"
            [attr.aria-label]="'memories.map' | t"
          >
            <div class="atlas" [style.inline-size.%]="100 * scale()">
              <img src="land.svg" [alt]="'memories.map' | t" />
              @for (p of places(); track p.example) {
                <button
                  type="button"
                  [attr.aria-pressed]="pin()?.example === p.example"
                  (click)="place(p)"
                  [attr.aria-label]="(p.name || ('memories.pin' | t)) + ' ' + i18n.number(+p.count)"
                  [style.inset-inline-start.%]="(180 + +(p.longitude ?? 0)) / 3.6"
                  [style.inset-block-start.%]="(90 - +(p.latitude ?? 0)) / 1.8"
                >
                  {{ i18n.number(+p.count) }}
                </button>
              }
            </div>
          </div>
        }

        <div class="chips-wrap">
          @for (p of places(); track p.example) {
            <button
              type="button"
              class="oc-chip"
              [attr.aria-pressed]="mode() === 'map' ? pin()?.example === p.example : null"
              (click)="place(p)"
            >
              <bdi>{{ p.name || ('memories.pin' | t) }}</bdi> · {{ i18n.number(+p.count) }}
            </button>
          }
        </div>
      }

      @if (mode() === 'year') {
        <h3 class="pin-heading">{{ i18n.number(year()) }} · {{ i18n.number(total()) }}</h3>
        <div class="chips-wrap">
          @for (month of months(); track month.key) {
            <button
              type="button"
              class="oc-chip"
              [attr.aria-pressed]="activeMonth() === month.key"
              (click)="chooseMonth(month.key)"
            >
              {{ i18n.civil(month.key + '-01', { month: 'long' }) }} ·
              {{ i18n.number(month.count) }}
            </button>
          }
        </div>
      }
    </section>

    <section class="observatory-panel" ocScrollAwaken aria-labelledby="journey-echoes-heading">
      <div class="section-head">
        <oc-journey-emblem kind="chronicle" [active]="io.loading()" />
        <div class="heading-group">
          <oc-living-text
            tag="h2"
            headingId="journey-echoes-heading"
            class="section-title"
            variant="display"
            reveal="curtain"
            [delayMs]="100"
            [durationMs]="1350"
            [text]="'memories.journeyEchoesTitle' | t"
          />
        </div>
      </div>

      @if (pin(); as selected) {
        <h3 #pinTitle class="pin-heading" tabindex="-1" aria-live="polite">
          <bdi>{{ selected.name || ('memories.pin' | t) }}</bdi> ·
          {{ i18n.number(+selected.count) }}
        </h3>
        <div class="chips-wrap">
          @if (groupOffset()) {
            <button
              type="button"
              class="oc-btn secondary glass-btn"
              (click)="place(selected, groupOffset() - 50)"
            >
              {{ 'common.previous' | t }}
            </button>
          }
          @if (groupOffset() + rows().length < +selected.count && rows().length) {
            <button
              type="button"
              class="oc-btn secondary glass-btn"
              (click)="place(selected, groupOffset() + 50)"
            >
              {{ 'common.next' | t }}
            </button>
          }
        </div>
      }

      @if (io.loading()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      }
      @if (io.error(); as e) {
        <div class="alert-bar" role="alert">
          <span>{{ e | t }}</span>
          <button type="button" class="oc-btn secondary glass-btn" (click)="retry()">
            {{ 'common.retry' | t }}
          </button>
        </div>
      }

      <div class="echo-grid">
        @for (row of rows(); track row.id) {
          <a class="sheet" (click)="remember(row.id)" [routerLink]="['/app/memories', row.id]">
            @if (images()[row.primary]; as image) {
              <img [src]="image" alt="" loading="lazy" />
            }
            <bdi>{{ row.title }}</bdi>
            <time>{{ i18n.civil(row.date) }}</time>
            @if (mode() === 'today') {
              <small class="echo-ago">{{ ago(row.date) }}</small>
            }
          </a>
        } @empty {
          @if (!io.loading() && !io.error() && (pin() || !places().length)) {
            <p class="empty-note">{{ 'memories.none' | t }}</p>
          }
        }
      </div>

      @if (offset() || more()) {
        <div class="chips-wrap">
          @if (offset()) {
            <button type="button" class="oc-btn secondary glass-btn" (click)="load(offset() - 50)">
              {{ 'common.previous' | t }}
            </button>
          }
          @if (more()) {
            <button type="button" class="oc-btn secondary glass-btn" (click)="load(offset() + 50)">
              {{ 'common.next' | t }}
            </button>
          }
        </div>
      }
    </section>
  </section>`,
})
export class JourneyPage {
  readonly scale = signal(1);
  readonly i18n = inject(I18n);
  private readonly session = inject(SessionCoordinator);
  private readonly workspace = inject(WorkspaceDomain);
  private readonly memories = inject(MemoriesDomain);
  private readonly live = inject(LiveResource);
  private readonly media = inject(MediaDomain);
  private readonly handoff = inject(MemoryComposerHandoff);
  private readonly router = inject(Router);
  readonly fields = ['days', 'memories', 'photos', 'books'] as const;
  readonly labels = { days: 'Days', memories: 'Memories', photos: 'Photos', books: 'Books' };
  readonly modes = computed(() => {
    const s = this.session.space();
    return [
      { key: 'today', date: null },
      { key: 'places', date: null },
      { key: 'map', date: null },
      ...[
        { key: 'anniversary', date: s?.since },
        { key: 'wedding', date: s?.wedding },
        { key: 'special', date: s?.specialDate },
        { key: 'engagement', date: s?.engagement },
      ].filter((x) => !!x.date),
    ];
  });
  readonly stats = signal<JourneyStatsModel | null>(null);
  readonly years = computed(() =>
    Object.keys(this.stats()?.byYear ?? {})
      .sort()
      .reverse(),
  );
  readonly images = signal<Record<string, string>>({});
  readonly rows = signal<MemoryCardModel[]>([]);
  readonly places = signal<Place[]>([]);
  readonly total = signal(0);
  readonly more = signal(false);
  readonly months = signal<{ key: string; count: number }[]>([]);
  readonly activeMonth = signal('');
  readonly mode = signal('today');
  readonly year = signal(0);
  readonly offset = signal(0);
  readonly groupOffset = signal(0);
  readonly io = new PrivateRequests(() => {
    this.rows.set([]);
    this.images.set({});
    this.places.set([]);
    this.stats.set(null);
    this.search = '';
    this.applied = '';
    this.pin.set(null);
  });
  readonly pin = signal<Place | null>(null);
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  private readonly pinTitle = viewChild<ElementRef<HTMLElement>>('pinTitle');
  private applied = '';
  search = '';

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((q) => {
        const nextMode = q.get('mode') ?? 'today';
        const resolved =
          nextMode === 'year' || this.modes().some((x) => x.key === nextMode) ? nextMode : 'today';
        this.mode.set(resolved);
        this.year.set(Number(q.get('year')));
        const saved = resolved === 'map' ? this.handoff.mapReturn : undefined;
        this.handoff.mapReturn = undefined;
        this.search = saved?.search ?? '';
        this.scale.set(saved?.scale ?? 1);
        this.load(saved?.offset ?? 0, saved);
      });
    effect(() => {
      const revision = this.live.revision();
      untracked(() => {
        this.io.read(this.workspace.journeyStats(), (s) => this.stats.set(s), 'stats');
        if (revision) this.load(this.offset(), this.context(''));
      });
    });
  }

  ago(value: string) {
    const currentYear = +new Intl.DateTimeFormat('en', {
      year: 'numeric',
      timeZone: this.i18n.zone(),
    }).format(new Date());
    return new Intl.RelativeTimeFormat(this.i18n.locale()).format(
      +value.slice(0, 4) - currentYear,
      'year',
    );
  }

  context(memory: string) {
    const view = this.viewport()?.nativeElement;
    const selected = this.pin();
    return selected
      ? {
          memory,
          pin: selected.example,
          scale: this.scale(),
          left: view?.scrollLeft ?? 0,
          top: view?.scrollTop ?? 0,
          offset: this.offset(),
          groupOffset: this.groupOffset(),
          search: this.applied,
        }
      : undefined;
  }

  remember(id: string) {
    this.handoff.mapReturn = this.context(id);
    this.handoff.returnQuery = undefined;
    this.handoff.position = null;
  }

  retry() {
    const selected = this.pin();
    if (selected) this.place(selected, this.groupOffset());
    else this.load(this.offset());
  }

  place(p: Place, offset = 0, focus = true) {
    if (this.mode() === 'map') {
      this.pin.set(p);
      this.groupOffset.set(offset);
      this.show([], false);
      this.io.read(this.workspace.pin(p.example, this.applied, offset), (r) => {
        if (!r.items.length && offset && +r.total > 0) {
          this.place(p, 0);
          return;
        }
        this.pin.set({ ...p, count: r.total });
        this.show(r.items, false);
        if (focus) requestAnimationFrame(() => this.pinTitle()?.nativeElement.focus());
      });
      return;
    }
    if (p.name)
      this.io.read(this.memories.saveFilters({ location: p.name }), (r) => {
        void this.router.navigate(['/app/memories'], { queryParams: { filters: r.id } });
      });
  }

  chooseMonth(key: string) {
    if (this.activeMonth() === key) {
      this.load();
      return;
    }
    this.activeMonth.set(key);
    this.month(key, 0);
  }

  month(key: string, offset: number) {
    this.offset.set(offset);
    this.io.read(
      this.memories.list({
        from: key + '-01',
        until: new Date(Date.UTC(this.year(), +key.slice(5), 0)).toISOString().slice(0, 10),
        sort: 'oldest',
        offset,
        limit: 50,
      }),
      (p) => this.show(p.items),
    );
  }

  show(items: MemoryCardModel[], page = true) {
    this.rows.set(items);
    if (page) this.more.set(items.length === 50);
    this.images.set({});
    for (const row of items)
      this.io.read(
        this.media.acquirePreview(row.primary, 'small'),
        (url) => {
          if (this.rows().includes(row))
            this.images.update((prev) => ({ ...prev, [row.primary]: url }));
        },
        row.primary,
      );
  }

  load(offset = 0, saved?: MemoryComposerHandoff['mapReturn']) {
    this.pin.set(null);
    this.images.set({});
    this.applied = saved?.search ?? this.search;
    this.offset.set(offset);
    this.places.set([]);
    this.rows.set([]);
    this.more.set(false);
    if (!offset) this.activeMonth.set('');
    const currentMode = this.mode();
    if (currentMode === 'year') {
      if (this.activeMonth()) this.month(this.activeMonth(), offset);
      else
        this.io.read(this.workspace.review(this.year(), offset), (r) => {
          this.total.set(+r.total);
          this.months.set(
            Object.entries(r.byMonth).map(([m, n]) => ({
              key: this.year() + '-' + m.padStart(2, '0'),
              count: +n,
            })),
          );
          this.show(r.memories.items);
        });
    } else if (currentMode === 'places' || currentMode === 'map') {
      this.io.read(this.workspace.places(this.applied, offset, currentMode === 'map'), (list) => {
        this.places.set(list);
        this.more.set(list.length === 50);
        if (saved) {
          const selected = list.find((p) => p.example === saved.pin);
          if (selected) this.place(selected, saved.groupOffset, !!saved.memory);
          requestAnimationFrame(() =>
            this.viewport()?.nativeElement.scrollTo(saved.left, saved.top),
          );
        }
      });
    } else
      this.io.read(this.workspace.journeyDiscover(currentMode as Mode, offset), (list) =>
        this.show(list),
      );
  }
}

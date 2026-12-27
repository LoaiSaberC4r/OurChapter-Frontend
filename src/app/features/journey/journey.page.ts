import {
  Component,
  ElementRef,
  viewChild,
  inject,
  effect,
  untracked,
  signal,
  computed,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SessionCoordinator } from '@core/auth/session';
import { LiveResource } from '@core/realtime/live-resource';
import { PrivateRequests } from '@core/operations/private-requests';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import {
  WorkspaceDomain,
  type JourneyStatsModel,
  type MemoryCardModel,
} from '@domains/workspace/index';
import { MemoriesDomain, MemoryComposerHandoff } from '@domains/memories/index';
import { MediaDomain } from '@domains/media/index';
import type { components } from '@generated/api';

type Place = components['schemas']['Place'];
type Mode = 'today' | 'anniversary' | 'wedding' | 'engagement' | 'special';
@Component({
  selector: 'oc-journey-page',
  imports: [TranslatePipe, FormsModule, RouterLink],
  template: ` <section class="oc-journey">
    <h1>{{ 'memories.journey' | t }}</h1>
    @if (stats(); as s) {
      <div class="flow">
        @for (field of fields; track field) {
          @if (s[field] !== null) {
            <div class="sheet">
              <span>{{ 'workspace.stat' + labels[field] | t }}</span>
              <h2>{{ i18n.number(+(s[field] ?? 0)) }}</h2>
            </div>
          }
        }
        <div class="sheet">
          {{ 'memories.places' | t
          }}<a routerLink="/app/journey" [queryParams]="{ mode: 'places' }">{{
            i18n.number(+s.locations)
          }}</a>
        </div>
        <div class="sheet">
          {{ 'memories.date' | t }}<strong>{{ i18n.number(+s.specialDates) }}</strong>
        </div>
      </div>
      <div class="sheet">
        <h2>{{ 'memories.review' | t }}</h2>
        @for (y of years(); track y) {
          <a class="actions" routerLink="/app/journey" [queryParams]="{ mode: 'year', year: y }"
            ><b>{{ i18n.number(+y) }}</b
            ><meter [attr.aria-label]="y" [value]="+(s.byYear[y] ?? 0)" [max]="+s.memories"></meter
            >{{ i18n.number(+(s.byYear[y] ?? 0)) }}</a
          >
        } @empty {
          <p>{{ 'memories.none' | t }}</p>
        }
      </div>
    }
    <nav class="actions">
      @for (m of modes(); track m.key) {
        <a
          class="action"
          routerLink="/app/journey"
          [class.accent]="mode === m.key"
          [queryParams]="{ mode: m.key }"
          >{{ 'memories.' + m.key | t }}
          @if (m.date) {
            · {{ i18n.civil(m.date) }}
          }
        </a>
      }
    </nav>
    @if (mode === 'places' || mode === 'map') {
      <div class="actions">
        <label
          >{{ 'memories.search' | t
          }}<input type="search" [(ngModel)]="search" (keyup.enter)="load()" /></label
        ><button (click)="load()">{{ 'memories.search' | t }}</button>
      </div>
      @if (mode === 'map') {
        <div class="actions">
          <button [disabled]="scale() >= 8" (click)="scale.set(scale() * 2)">
            {{ 'memories.zoomIn' | t }}
          </button>
          <button [disabled]="scale() <= 1" (click)="scale.set(scale() / 2)">
            {{ 'memories.zoomOut' | t }}
          </button>
          <output>{{ i18n.number(scale()) }}×</output>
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
      <div class="actions">
        @for (p of places(); track p.example) {
          <button
            [attr.aria-pressed]="mode === 'map' ? pin()?.example === p.example : null"
            (click)="place(p)"
          >
            <bdi>{{ p.name || ('memories.pin' | t) }}</bdi> · {{ i18n.number(+p.count) }}
          </button>
        }
      </div>
    }
    @if (mode === 'year') {
      <h2>{{ i18n.number(year) }} · {{ i18n.number(total()) }}</h2>
      <div class="actions">
        @for (month of months(); track month.key) {
          <button
            [attr.aria-pressed]="activeMonth() === month.key"
            (click)="chooseMonth(month.key)"
          >
            {{ i18n.civil(month.key + '-01', { month: 'long' }) }} · {{ i18n.number(month.count) }}
          </button>
        }
      </div>
    }
    @if (pin(); as selected) {
      <h2 #pinTitle tabindex="-1" aria-live="polite">
        <bdi>{{ selected.name || ('memories.pin' | t) }}</bdi> · {{ i18n.number(+selected.count) }}
      </h2>
      <div class="actions">
        @if (groupOffset) {
          <button (click)="place(selected, groupOffset - 50)">{{ 'common.previous' | t }}</button>
        }
        @if (groupOffset + rows().length < +selected.count && rows().length) {
          <button (click)="place(selected, groupOffset + 50)">{{ 'common.next' | t }}</button>
        }
      </div>
    }
    @if (io.loading()) {
      <p role="status">{{ 'common.loading' | t }}</p>
    }
    @if (io.error(); as e) {
      <p role="alert">
        {{ e | t }} <button (click)="retry()">{{ 'common.retry' | t }}</button>
      </p>
    }
    <div class="flow">
      @for (row of rows(); track row.id) {
        <a class="sheet" (click)="remember(row.id)" [routerLink]="['/app/memories', row.id]">
          @if (images()[row.primary]; as image) {
            <img [src]="image" alt="" loading="lazy" />
          }
          <bdi>{{ row.title }}</bdi><time>{{ i18n.civil(row.date) }}</time>
          @if (mode === 'today') {
            <small>{{ ago(row.date) }}</small>
          }
        </a>
      } @empty {
        @if (!io.loading() && !io.error() && (pin() || !places().length)) {
          <p>{{ 'memories.none' | t }}</p>
        }
      }
    </div>
    <div class="actions">
      @if (offset) {
        <button (click)="load(offset - 50)">{{ 'common.previous' | t }}</button>
      }
      @if (more()) {
        <button (click)="load(offset + 50)">{{ 'common.next' | t }}</button>
      }
    </div>
  </section>`,
  styles: `
    .viewport {
      overflow: auto;
      max-block-size: 60dvh;
      overscroll-behavior: contain;
      border-radius: var(--r16);
    }
    .atlas {
      position: relative;
      overflow: hidden;
      border-radius: var(--r16);
    }
    .atlas img {
      display: block;
      inline-size: 100%;
    }
    .atlas button {
      position: absolute;
      transform: translate(-50%, -50%);
      min-inline-size: 2.75rem;
      border-radius: 50%;
      background: var(--primary);
      color: var(--on-primary);
    }
    a.sheet img {
      inline-size: 100%;
      aspect-ratio: 4/3;
      object-fit: cover;
      border-radius: var(--r12);
    }
    meter {
      flex: 1;
      min-inline-size: 3rem;
      block-size: 1.4rem;
    }
  `,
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
  groupOffset = 0;
  mode = 'today';
  year = 0;
  offset = 0;
  search = '';
  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((q) => {
        const mode = q.get('mode') ?? 'today';
        this.mode = mode === 'year' || this.modes().some((x) => x.key === mode) ? mode : 'today';
        this.year = Number(q.get('year'));
        const saved = this.mode === 'map' ? this.handoff.mapReturn : undefined;
        this.handoff.mapReturn = undefined;
        this.search = saved?.search ?? '';
        this.scale.set(saved?.scale ?? 1);
        this.load(saved?.offset ?? 0, saved);
      });
    effect(() => {
      const revision = this.live.revision();
      untracked(() => {
        this.io.read(this.workspace.journeyStats(), (s) => this.stats.set(s), 'stats');
        if (revision) this.load(this.offset, this.context(''));
      });
    });
  }
  ago(value: string) {
    const year = +new Intl.DateTimeFormat('en', {
      year: 'numeric',
      timeZone: this.i18n.zone(),
    }).format(new Date());
    return new Intl.RelativeTimeFormat(this.i18n.locale()).format(
      +value.slice(0, 4) - year,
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
          offset: this.offset,
          groupOffset: this.groupOffset,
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
    if (selected) this.place(selected, this.groupOffset);
    else this.load(this.offset);
  }
  place(p: Place, offset = 0, focus = true) {
    if (this.mode === 'map') {
      this.pin.set(p);
      this.groupOffset = offset;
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
    this.offset = offset;
    this.io.read(
      this.memories.list({
        from: key + '-01',
        until: new Date(Date.UTC(this.year, +key.slice(5), 0)).toISOString().slice(0, 10),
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
    this.offset = offset;
    this.places.set([]);
    this.rows.set([]);
    this.more.set(false);
    if (!offset) this.activeMonth.set('');
    if (this.mode === 'year') {
      if (this.activeMonth()) this.month(this.activeMonth(), offset);
      else
        this.io.read(this.workspace.review(this.year, offset), (r) => {
          this.total.set(+r.total);
          this.months.set(
            Object.entries(r.byMonth).map(([m, n]) => ({
              key: this.year + '-' + m.padStart(2, '0'),
              count: +n,
            })),
          );
          this.show(r.memories.items);
        });
    } else if (this.mode === 'places' || this.mode === 'map') {
      this.io.read(this.workspace.places(this.applied, offset, this.mode === 'map'), (list) => {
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
      this.io.read(this.workspace.journeyDiscover(this.mode as Mode, offset), (list) =>
        this.show(list),
      );
  }
}

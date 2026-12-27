import { PrivateRequests } from '@core/operations/private-requests';
import { MemoriesDomain } from '@domains/memories/index';
import { LiveResource } from '@core/realtime/live-resource';
import { untracked } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  LucideBookOpen,
  LucideCalendar,
  LucideFolderOpen,
  LucidePlus,
  LucideRefreshCw,
  LucideSparkles,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { CategoriesDomain, categoryNumeric, type CategoryModel } from '@domains/categories/index';
import { MediaDomain, type PrivateMediaHandle } from '@domains/media/index';
import {
  bookCoverMediaId,
  WorkspaceDomain,
  type BookSummaryModel,
  type JourneyStatsModel,
  type MemoryCardModel,
} from '@domains/workspace/index';
import { PartnerInvitationPanel } from '@features/invitations/index';
import { Button } from '@shared/ui/buttons';
import { CoupleHeader, PhotoCard, Stat } from '@shared/ui/cards';
import { NoticeView, StateView } from '@shared/ui/feedback';

@Component({
  selector: 'oc-dashboard-page',
  imports: [
    RouterLink,
    TranslatePipe,
    LucideBookOpen,
    LucideCalendar,
    LucideFolderOpen,
    LucidePlus,
    LucideRefreshCw,
    LucideSparkles,
    Button,
    CoupleHeader,
    PhotoCard,
    Stat,
    NoticeView,
    StateView,
    PartnerInvitationPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dashboard oc-stack">
      <div class="oc-row oc-between">
        <h1>{{ 'workspace.homeTitle' | t }}</h1>
        <button
          ocButton
          variant="secondary"
          data-testid="dashboard-refresh"
          [loading]="refreshing()"
          (click)="refreshAll()"
        >
          <svg lucideRefreshCw [size]="16" aria-hidden="true"></svg>
          {{ (refreshing() ? 'workspace.refreshing' : 'workspace.refresh') | t }}
        </button>
      </div>

      @if (welcomeBanner()) {
        <oc-notice
          tone="success"
          [dismissLabel]="'common.close' | t"
          (dismiss)="welcomeBanner.set('')"
        >
          {{ welcomeBanner() }}
        </oc-notice>
      }

      @if (space(); as current) {
        <section
          class="oc-panel oc-stack couple-hero"
          [style.border-inline-start-color]="current.color || null"
          aria-labelledby="couple-overview-heading"
          data-testid="couple-overview"
        >
          <div class="oc-row oc-between hero-top">
            <oc-couple-header [heading]="current.name" [preview]="couplePhotoUrl()">
              <span class="badge" [class.active]="current.active" data-testid="membership-badge">
                {{ (current.active ? 'workspace.statusActive' : 'workspace.statusPending') | t }}
              </span>
              <span class="oc-metadata">
                {{ 'workspace.partnersCount' | t: { count: current.partners.length } }}
              </span>
            </oc-couple-header>
            <div class="oc-row">
              <a
                routerLink="/app/memories/new"
                class="oc-btn"
                data-testid="dashboard-create-memory"
              >
                <svg lucidePlus [size]="16" aria-hidden="true"></svg>
                {{ 'workspace.createMemory' | t }}
              </a>
              <a
                routerLink="/app/memories"
                class="oc-btn secondary"
                data-testid="dashboard-browse-memories"
              >
                {{ 'workspace.browseMemories' | t }}
              </a>
              <a
                routerLink="/app/categories"
                class="oc-btn secondary"
                data-testid="dashboard-manage-categories"
              >
                {{ 'workspace.manageCategories' | t }}
              </a>
              <a
                routerLink="/app/media"
                class="oc-btn secondary"
                data-testid="dashboard-open-media"
              >
                {{ 'workspace.openMediaLibrary' | t }}
              </a>
              <a routerLink="/app/settings/space" class="oc-btn secondary">
                {{ 'workspace.editSpace' | t }}
              </a>
            </div>
          </div>

          <div class="overview-grid">
            <div class="oc-stack story-block">
              <h2 id="couple-overview-heading" class="section-sub">
                {{ 'workspace.storyHeading' | t }}
              </h2>
              @if (current.story) {
                <p class="story-text">
                  <bdi>{{ current.story }}</bdi>
                </p>
              } @else {
                <p class="oc-metadata">{{ 'workspace.storyEmpty' | t }}</p>
              }
            </div>

            <div class="oc-stack dates-block">
              <h2 class="section-sub oc-row">
                <svg lucideCalendar [size]="18" aria-hidden="true"></svg>
                {{ 'workspace.datesHeading' | t }}
              </h2>
              @if (recordedDates().length) {
                <dl class="dates-list">
                  @for (item of recordedDates(); track item.label) {
                    <div class="date-row">
                      <dt>{{ item.label }}</dt>
                      <dd>
                        <bdi>{{ item.formatted }}</bdi>
                      </dd>
                    </div>
                  }
                </dl>
              } @else {
                <p class="oc-metadata">{{ 'workspace.datesEmpty' | t }}</p>
              }
            </div>
          </div>
        </section>

        @if (!current.active) {
          <oc-partner-invitation-panel [active]="false" (membershipChanged)="refreshAll()" />
        }
      }

      <div class="oc-journey">
        @if (nextDate(); as next) {
          <a routerLink="/app/journey" [queryParams]="{ mode: next.mode }" class="sheet">
            <small>{{ 'memories.upcoming' | t }}</small>
            <strong>{{ 'memories.' + next.mode | t }} · {{ formatCivil(next.day) }}</strong>
          </a>
        }
        <nav class="actions" [attr.aria-label]="'memories.journey' | t">
          <a class="action" routerLink="/app/memories" [queryParams]="{ favorite: 'personal' }">{{
            'memories.mine' | t
          }}</a>
          <a class="action" routerLink="/app/memories" [queryParams]="{ favorite: 'shared' }">{{
            'memories.shared' | t
          }}</a>
          <a class="action accent" routerLink="/app/memories" [queryParams]="{ view: 'book' }">{{
            'memories.reader' | t
          }}</a>
          <a class="action" routerLink="/app/journey">{{ 'memories.journey' | t }}</a>
          <a class="action" routerLink="/app/notifications">{{ 'memories.inbox' | t }}</a>
          <a class="action" routerLink="/app/capsules"
            >{{ 'memories.capsules' | t }}
            @if (available()) {
              · {{ 'memories.available' | t }}
            }
          </a>
          @if (space()?.active) {
            <a class="action" routerLink="/app/capsules/new">{{ 'memories.newCapsule' | t }}</a>
          }
          <a class="action" routerLink="/app/recovery"
            >{{ 'memories.recovery' | t }}
            @if (requested()) {
              · {{ 'memories.approval' | t }}
            }
          </a>
        </nav>
      </div>
      <section class="oc-stack" aria-labelledby="journey-heading" data-testid="journey-section">
        <h2 id="journey-heading" class="oc-row">
          <svg lucideSparkles [size]="20" aria-hidden="true"></svg>
          {{ 'workspace.journeyTitle' | t }}
        </h2>

        @if (journeyLoading()) {
          <oc-state state="loading" [label]="'common.loading' | t" />
        } @else if (journeyError()) {
          <oc-state
            state="error"
            [label]="'workspace.journeyUnavailable' | t"
            [actionLabel]="'workspace.retrySection' | t"
            (action)="loadJourney()"
          />
        } @else if (stats(); as s) {
          <div class="stats-grid">
            @if (s.days !== null && s.days !== undefined) {
              <oc-stat [label]="'workspace.statDays' | t" [value]="formatNumber(s.days)" />
            }
            <oc-stat [label]="'workspace.statMemories' | t" [value]="formatNumber(s.memories)" />
            <oc-stat
              [label]="'workspace.statCategories' | t"
              [value]="formatNumber(visibleCategoriesCount())"
            />
            <oc-stat [label]="'workspace.statPhotos' | t" [value]="formatNumber(s.photos)" />
            <oc-stat [label]="'workspace.statBooks' | t" [value]="formatNumber(s.books)" />
            <oc-stat [label]="'workspace.statLocations' | t" [value]="formatNumber(s.locations)" />
            <oc-stat
              [label]="'workspace.statSpecialDates' | t"
              [value]="formatNumber(s.specialDates)"
            />
          </div>

          <div class="oc-panel oc-stack">
            <h3>{{ 'workspace.onThisDayTitle' | t }}</h3>
            @if (onThisDay().length) {
              <div class="oc-cluster">
                @for (item of onThisDay(); track item.id) {
                  <oc-card
                    kind="memory"
                    [title]="item.title"
                    [meta]="memoryMeta(item)"
                    [alt]="memoryAlt(item)"
                    [preview]="previewFor(item.primary)"
                    [lockedLabel]="'workspace.recentMemoriesLocked' | t"
                    (choose)="openMemory(item.id)"
                  />
                }
              </div>
            } @else {
              <p class="oc-metadata">{{ 'workspace.onThisDayEmpty' | t }}</p>
            }
          </div>
        }
      </section>

      <section
        class="oc-stack"
        aria-labelledby="recent-memories-heading"
        data-testid="memories-section"
      >
        <div class="oc-row oc-between">
          <h2 id="recent-memories-heading">{{ 'workspace.recentMemoriesTitle' | t }}</h2>
          <a routerLink="/app/memories" class="oc-btn ghost">
            {{ 'workspace.recentMemoriesViewAll' | t }}
          </a>
        </div>
        @if (memoriesLoading()) {
          <oc-state state="loading" [label]="'common.loading' | t" />
        } @else if (memoriesError()) {
          <oc-state
            state="error"
            [label]="'workspace.recentMemoriesUnavailable' | t"
            [actionLabel]="'workspace.retrySection' | t"
            (action)="loadMemories()"
          />
        } @else if (memories().length) {
          <div class="oc-cluster">
            @for (item of memories(); track item.id) {
              <oc-card
                kind="memory"
                [title]="item.title"
                [meta]="memoryMeta(item)"
                [alt]="memoryAlt(item)"
                [preview]="previewFor(item.primary)"
                [lockedLabel]="'workspace.recentMemoriesLocked' | t"
                (choose)="openMemory(item.id)"
              />
            }
          </div>
        } @else {
          <oc-state state="empty" [label]="'workspace.recentMemoriesEmpty' | t" />
        }
      </section>

      <section
        class="oc-stack"
        aria-labelledby="categories-overview-heading"
        data-testid="categories-section"
      >
        <div class="oc-row oc-between">
          <h2 id="categories-overview-heading" class="oc-row">
            <svg lucideFolderOpen [size]="20" aria-hidden="true"></svg>
            {{ 'workspace.categoriesOverviewTitle' | t }}
          </h2>
          <a routerLink="/app/categories" class="oc-btn ghost">
            {{ 'workspace.categoriesViewAll' | t }}
          </a>
        </div>
        @if (categoriesLoading()) {
          <oc-state state="loading" [label]="'common.loading' | t" />
        } @else if (categoriesError()) {
          <oc-state
            state="error"
            [label]="'workspace.categoriesOverviewUnavailable' | t"
            [actionLabel]="'workspace.retrySection' | t"
            (action)="loadCategories()"
          />
        } @else if (featuredCategories().length) {
          <div class="oc-cluster">
            @for (cat of featuredCategories(); track cat.id) {
              <oc-card
                kind="category"
                [title]="cat.name"
                [meta]="categoryMeta(cat)"
                [alt]="cat.name"
                [preview]="categoryPreview(cat)"
                [lockedLabel]="'common.unavailable' | t"
                (choose)="openCategory(cat.id)"
              />
            }
          </div>
        } @else {
          <oc-state state="empty" [label]="'workspace.categoriesOverviewEmpty' | t" />
        }
      </section>

      <section class="oc-stack" aria-labelledby="recent-books-heading" data-testid="books-section">
        <h2 id="recent-books-heading" class="oc-row">
          <svg lucideBookOpen [size]="20" aria-hidden="true"></svg>
          <a routerLink="/app/books">{{ 'books.library' | t }}</a>
        </h2>
        @if (booksLoading()) {
          <oc-state state="loading" [label]="'common.loading' | t" />
        } @else if (booksError()) {
          <oc-state
            state="error"
            [label]="'workspace.recentBooksUnavailable' | t"
            [actionLabel]="'workspace.retrySection' | t"
            (action)="loadBooks()"
          />
        } @else if (books().length) {
          <div class="oc-cluster">
            @for (book of books(); track book.id) {
              <oc-card
                kind="book"
                [title]="book.title"
                [meta]="bookMeta(book)"
                [alt]="bookCoverAlt(book)"
                [preview]="previewFor(bookCoverId(book))"
                [lockedLabel]="'workspace.recentBooksLocked' | t"
                (choose)="openBook(book.id)"
              >
                <div class="book-meta-row">
                  <span class="badge" [class.active]="book.final">
                    {{
                      (book.final ? 'workspace.bookStatusFinal' : 'workspace.bookStatusDraft') | t
                    }}
                  </span>
                  <small class="oc-metadata">
                    {{ 'workspace.bookVersion' | t: { version: numberOf(book.version) } }}
                  </small>
                </div>
              </oc-card>
            }
          </div>
        } @else {
          <oc-state state="empty" [label]="'workspace.recentBooksEmpty' | t" />
        }
      </section>

      <aside class="oc-panel phase-note oc-stack">
        <h3>{{ 'workspace.phaseInfoTitle' | t }}</h3>
        <p class="oc-metadata">{{ 'workspace.phaseInfoBody' | t }}</p>
      </aside>
    </div>
  `,
  styles: `
    .couple-hero {
      border-inline-start-width: 0.35rem;
    }
    .overview-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
      gap: var(--s6);
      padding-block-start: var(--s3);
      border-block-start: 1px solid var(--border);
    }
    .section-sub {
      font-size: 1.125rem;
    }
    .story-text {
      white-space: pre-wrap;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 0.15rem 0.65rem;
      border-radius: 2rem;
      font-size: 0.8125rem;
      font-weight: 600;
      background: var(--surface);
      border: 1px solid var(--warning);
      color: var(--warning);
      margin-inline-end: var(--s2);
    }
    .badge.active {
      border-color: var(--success);
      color: var(--success);
    }
    .dates-list {
      display: grid;
      gap: var(--s2);
    }
    .date-row {
      display: flex;
      justify-content: space-between;
      gap: var(--s3);
      flex-wrap: wrap;
      padding-block-end: var(--s2);
      border-block-end: 1px solid var(--border);
    }
    .date-row dt {
      color: var(--muted);
      font-size: 0.875rem;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr));
      gap: var(--s3);
    }
    .book-meta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--s2);
      padding-block-start: var(--s1);
    }
    .phase-note {
      background: var(--surface-alt);
      gap: var(--s2);
    }
    .phase-note p {
      color: var(--text);
    }
  `,
})
export class DashboardPage implements OnInit, OnDestroy {
  private readonly session = inject(SessionCoordinator);
  private readonly workspace = inject(WorkspaceDomain);
  private readonly categoriesDomain = inject(CategoriesDomain);
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly router = inject(Router);
  protected openBook(id: string) {
    void this.router.navigate(['/app/books', id]);
  }
  private readonly i18n = inject(I18n);

  protected readonly space = this.session.space;
  protected readonly welcomeBanner = signal(this.consumeWelcomeBanner());
  protected readonly refreshing = signal(false);

  protected readonly couplePhotoUrl = signal('');
  protected readonly journeyLoading = signal(true);
  protected readonly journeyError = signal(false);
  protected readonly stats = signal<JourneyStatsModel | null>(null);
  protected readonly onThisDay = signal<readonly MemoryCardModel[]>([]);

  protected readonly memoriesLoading = signal(true);
  protected readonly memoriesError = signal(false);
  protected readonly memories = signal<readonly MemoryCardModel[]>([]);

  protected readonly categoriesLoading = signal(true);
  protected readonly categoriesError = signal(false);
  protected readonly categories = signal<readonly CategoryModel[]>([]);
  private readonly defaultCategoryImageUrl = signal('');

  protected readonly booksLoading = signal(true);
  protected readonly booksError = signal(false);
  protected readonly books = signal<readonly BookSummaryModel[]>([]);

  protected readonly visibleCategoriesCount = computed(
    () => this.categories().filter((c) => !c.hidden).length,
  );
  protected readonly featuredCategories = computed(() =>
    this.categories()
      .filter((c) => !c.hidden)
      .slice(0, 6),
  );

  private readonly photoUrls = signal<Readonly<Record<string, string>>>({});
  private readonly mediaHandles = new Map<string, PrivateMediaHandle>();
  private readonly pendingMediaIds = new Set<string>();
  private readonly subs = new Set<Subscription>();
  private onThisDayLoading = false;
  private couplePhotoHandle?: PrivateMediaHandle;
  private couplePhotoSub?: Subscription;
  private loadedCouplePhotoId = '';
  private unregisterLifecycle?: () => void;

  protected readonly recordedDates = computed(() => {
    const current = this.space();
    if (!current) return [];
    const pairs: readonly [string, string | null][] = [
      [this.i18n.t('workspace.sinceLabel'), current.since],
      [this.i18n.t('workspace.engagementLabel'), current.engagement],
      [this.i18n.t('workspace.weddingLabel'), current.wedding],
      [this.i18n.t('workspace.specialDateLabel'), current.specialDate],
    ];
    return pairs
      .filter((entry): entry is [string, string] => !!entry[1])
      .map(([label, value]) => ({
        label,
        formatted: this.formatCivil(value),
      }));
  });

  constructor() {
    this.unregisterLifecycle = this.lifecycle.register(() => this.clearAllMedia());
    effect(() => {
      const current = this.space();
      const targetId = current?.photoId ?? '';
      if (!targetId) {
        this.releaseCouplePhoto();
        return;
      }
      if (targetId === this.loadedCouplePhotoId) return;
      this.releaseCouplePhoto();
      this.loadedCouplePhotoId = targetId;
      this.couplePhotoSub = this.media.loadPreview(targetId).subscribe({
        next: (handle) => {
          this.couplePhotoHandle = handle;
          this.couplePhotoUrl.set(handle.url);
        },
        error: () => {
          this.couplePhotoUrl.set('');
        },
      });
    });
  }

  protected readonly nextDate = computed(() => {
    const s = this.space();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: this.i18n.zone(),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const part = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const today = part('year') + '-' + part('month') + '-' + part('day');
    const dates: { mode: string; day: string }[] = [];
    for (const [mode, date] of [
      ['anniversary', s?.since],
      ['wedding', s?.wedding],
      ['special', s?.specialDate],
      ['engagement', s?.engagement],
    ] as const) {
      if (!date) continue;
      const start = Math.max(+part('year'), +date.slice(0, 4));
      for (let year = start; year <= start + 8 && year <= 9999; year++) {
        const day = year + date.slice(4);
        if (day >= today && new Date(day + 'T00:00Z').toISOString().slice(0, 10) === day) {
          dates.push({ mode, day });
          break;
        }
      }
    }
    return dates.sort((a, b) => a.day.localeCompare(b.day))[0];
  });
  protected readonly available = signal(false);
  protected readonly requested = signal(false);
  private readonly library = inject(MemoriesDomain);
  private readonly snapshots = new PrivateRequests(() => {
    this.available.set(false);
    this.requested.set(false);
  });
  private readonly live = inject(LiveResource);
  private readonly updates = effect(() => {
    if (this.live.revision()) untracked(() => this.loadSections());
  });
  ngOnInit() {
    this.loadSections();
  }

  protected async refreshAll() {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    try {
      await this.session.revalidate();
      this.loadSections();
    } finally {
      this.refreshing.set(false);
    }
  }

  private loadSections() {
    if (this.space()?.active) {
      this.snapshots.read(
        this.workspace.capsules(),
        (rows) => this.available.set(rows.some((c) => c.available)),
        'capsules',
        () => this.available.set(false),
      );
      this.snapshots.read(
        this.library.deleted(0),
        (rows) =>
          this.requested.set(
            rows.some((d) => d.state === 'pending' && d.proposedBy !== this.session.account()?.id),
          ),
        'approvals',
        () => this.requested.set(false),
      );
    }
    this.loadJourney();
    this.loadMemories();
    this.loadCategories();
    this.loadBooks();
  }

  protected loadCategories() {
    this.categoriesLoading.set(true);
    this.categoriesError.set(false);
    const defaultSub = this.categoriesDomain.loadDefaultImage().subscribe({
      next: (url) => this.defaultCategoryImageUrl.set(url),
      error: () => {
        /* neutral icon fallback */
      },
    });
    this.track(defaultSub);

    const sub = this.categoriesDomain.list().subscribe({
      next: (rows) => {
        this.categories.set(rows);
        this.categoriesLoading.set(false);
        this.ensurePreviewIds(
          rows
            .filter((c) => !c.hidden)
            .slice(0, 6)
            .map((c) => c.image),
        );
        this.pruneUnusedMedia();
      },
      error: () => {
        this.categories.set([]);
        this.categoriesError.set(true);
        this.categoriesLoading.set(false);
        this.pruneUnusedMedia();
      },
    });
    this.track(sub);
  }

  protected openMemory(id: string): void {
    void this.router.navigate(['/app/memories', id]);
  }

  protected openCategory(id: string): void {
    void this.router.navigate(['/app/memories'], { queryParams: { category: id } });
  }

  protected categoryMeta(cat: CategoryModel): string {
    return this.i18n.t('categories.memoryCount', { count: categoryNumeric(cat.memoryCount) });
  }

  protected categoryPreview(cat: CategoryModel): string {
    if (cat.image) {
      const url = this.previewFor(cat.image);
      if (url) return url;
    }
    if (cat.representative && cat.representative.startsWith('data:image/png;base64,')) {
      const artwork = this.categoriesDomain.resolveInlineArtwork(cat.representative);
      if (artwork) return artwork;
    }
    return this.defaultCategoryImageUrl();
  }

  protected loadJourney() {
    this.journeyLoading.set(true);
    this.journeyError.set(false);
    const sub = this.workspace.journeyStats().subscribe({
      next: (result) => {
        this.stats.set(result);
        this.journeyLoading.set(false);
      },
      error: () => {
        this.stats.set(null);
        this.journeyError.set(true);
        this.journeyLoading.set(false);
      },
    });
    this.track(sub);

    this.onThisDayLoading = true;
    const todaySub = this.workspace.journeyDiscover('today', 0).subscribe({
      next: (items) => {
        const bounded = items.slice(0, 4);
        this.onThisDay.set(bounded);
        this.onThisDayLoading = false;
        this.ensurePreviewIds(bounded.map((item) => item.primary));
        this.pruneUnusedMedia();
      },
      error: () => {
        this.onThisDay.set([]);
        this.onThisDayLoading = false;
        this.pruneUnusedMedia();
      },
    });
    this.track(todaySub);
  }

  protected loadMemories() {
    this.memoriesLoading.set(true);
    this.memoriesError.set(false);
    const sub = this.workspace.recentMemories(6).subscribe({
      next: (page) => {
        const items = page.items.slice(0, 6);
        this.memories.set(items);
        this.memoriesLoading.set(false);
        this.ensurePreviewIds(items.map((item) => item.primary));
        this.pruneUnusedMedia();
      },
      error: () => {
        this.memories.set([]);
        this.memoriesError.set(true);
        this.memoriesLoading.set(false);
        this.pruneUnusedMedia();
      },
    });
    this.track(sub);
  }

  protected loadBooks() {
    this.booksLoading.set(true);
    this.booksError.set(false);
    const sub = this.workspace.recentBooks().subscribe({
      next: (items) => {
        const bounded = items.slice(0, 4);
        this.books.set(bounded);
        this.booksLoading.set(false);
        this.ensurePreviewIds(bounded.map((book) => bookCoverMediaId(book)));
        this.pruneUnusedMedia();
      },
      error: () => {
        this.books.set([]);
        this.booksError.set(true);
        this.booksLoading.set(false);
        this.pruneUnusedMedia();
      },
    });
    this.track(sub);
  }

  protected formatNumber(value: number | string): string {
    const n = Number(value);
    return Number.isFinite(n) ? this.i18n.number(n) : String(value);
  }

  protected numberOf(value: number | string): number {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  protected memoryMeta(item: MemoryCardModel): string {
    const date = this.formatCivil(item.date);
    return item.location ? `${date} · ${item.location}` : date;
  }

  protected memoryAlt(item: MemoryCardModel): string {
    return this.i18n.t('workspace.recentMemoriesPhotoAlt', { title: item.title });
  }

  protected previewFor(assetId: string | null | undefined): string {
    return assetId ? (this.photoUrls()[assetId] ?? '') : '';
  }

  protected bookCoverId(book: BookSummaryModel): string | null {
    return bookCoverMediaId(book);
  }

  protected bookCoverAlt(book: BookSummaryModel): string {
    return this.i18n.t('workspace.recentBooksCoverAlt', { title: book.title });
  }

  protected bookMeta(book: BookSummaryModel): string {
    const stamp = this.bookTimestamp(book);
    return stamp ? this.i18n.t('workspace.bookUpdated', { date: stamp }) : '';
  }

  protected bookTimestamp(book: BookSummaryModel): string {
    const raw = book.updated ?? book.created;
    if (!raw) return '';
    try {
      return this.i18n.instant(raw);
    } catch {
      return '';
    }
  }

  private formatCivil(value: string): string {
    try {
      return this.i18n.civil(value);
    } catch {
      return value;
    }
  }

  private consumeWelcomeBanner(): string {
    const banner = this.session.banner();
    if (banner === 'invitation-accepted') {
      this.session.consumeBanner();
      return this.i18n.t('auth.bannerInvitationAccepted');
    }
    return '';
  }

  private ensurePreviewIds(assetIds: readonly (string | null | undefined)[]) {
    for (const assetId of assetIds) {
      if (!assetId || this.mediaHandles.has(assetId) || this.pendingMediaIds.has(assetId)) {
        continue;
      }
      this.pendingMediaIds.add(assetId);
      const sub = this.media.loadPreview(assetId).subscribe({
        next: (handle) => {
          this.pendingMediaIds.delete(assetId);
          this.mediaHandles.get(assetId)?.release();
          this.mediaHandles.set(assetId, handle);
          this.photoUrls.update((current) => ({ ...current, [assetId]: handle.url }));
        },
        error: () => {
          this.pendingMediaIds.delete(assetId);
          /* Card displays neutral fallback icon when media is unavailable. */
        },
      });
      this.track(sub);
    }
  }

  private pruneUnusedMedia() {
    if (
      this.onThisDayLoading ||
      this.memoriesLoading() ||
      this.categoriesLoading() ||
      this.booksLoading()
    )
      return;
    const activeIds = new Set<string>();
    for (const item of this.onThisDay()) {
      if (item.primary) activeIds.add(item.primary);
    }
    for (const item of this.memories()) {
      if (item.primary) activeIds.add(item.primary);
    }
    for (const cat of this.featuredCategories()) {
      if (cat.image) activeIds.add(cat.image);
    }
    for (const book of this.books()) {
      const coverId = bookCoverMediaId(book);
      if (coverId) activeIds.add(coverId);
    }
    let changed = false;
    for (const [assetId, handle] of this.mediaHandles.entries()) {
      if (!activeIds.has(assetId)) {
        handle.release();
        this.mediaHandles.delete(assetId);
        changed = true;
      }
    }
    if (changed) {
      this.photoUrls.set(
        Object.fromEntries(
          Array.from(this.mediaHandles.entries(), ([id, handle]) => [id, handle.url]),
        ),
      );
    }
  }

  private track(sub: Subscription) {
    this.subs.add(sub);
    sub.add(() => this.subs.delete(sub));
  }

  private releaseCouplePhoto() {
    this.couplePhotoSub?.unsubscribe();
    this.couplePhotoSub = undefined;
    this.couplePhotoHandle?.release();
    this.couplePhotoHandle = undefined;
    this.loadedCouplePhotoId = '';
    this.couplePhotoUrl.set('');
  }

  private clearAllMedia() {
    this.releaseCouplePhoto();
    for (const sub of this.subs) sub.unsubscribe();
    this.subs.clear();
    this.pendingMediaIds.clear();
    for (const handle of this.mediaHandles.values()) handle.release();
    this.mediaHandles.clear();
    this.photoUrls.set({});
  }

  ngOnDestroy() {
    this.unregisterLifecycle?.();
    this.clearAllMedia();
  }
}

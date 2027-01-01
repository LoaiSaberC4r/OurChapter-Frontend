import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  OnDestroy,
  OnInit,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  LucideBell,
  LucideBookOpen,
  LucideCompass,
  LucideHeart,
  LucideHourglass,
  LucidePlus,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideSparkles,
  LucideStar,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { PrivateRequests } from '@core/operations/private-requests';
import { LiveResource } from '@core/realtime/live-resource';
import { CategoriesDomain, type CategoryModel } from '@domains/categories/index';
import { MediaDomain, type PrivateMediaHandle } from '@domains/media/index';
import { MemoriesDomain } from '@domains/memories/index';
import {
  bookCoverMediaId,
  WorkspaceDomain,
  type BookSummaryModel,
  type JourneyStatsModel,
  type MemoryCardModel,
} from '@domains/workspace/index';
import { PartnerInvitationPanel } from '@features/invitations/index';
import { LivingText } from '@shared/typography/living-text';
import { Button } from '@shared/ui/buttons';
import { NoticeView, ToastService } from '@shared/ui/feedback';
import { CategoryFolios } from './category-folios';
import { JourneyConstellation } from './journey-constellation';
import { LivingMemoryWall } from './living-memory-wall';
import { SanctuaryEmblem } from './sanctuary-emblem';
import { SanctuaryHero, type RecordedDateItem, type UpcomingMilestone } from './sanctuary-hero';
import { ScrollAwaken } from './scroll-awaken';
import { TactileBookshelf } from './tactile-bookshelf';

function civilDaysBetween(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(fromIso + 'T00:00:00Z');
  const toMs = Date.parse(toIso + 'T00:00:00Z');
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0;
  return Math.max(0, Math.round((toMs - fromMs) / 86_400_000));
}

@Component({
  selector: 'oc-dashboard-page',
  imports: [
    RouterLink,
    TranslatePipe,
    LucideBell,
    LucideBookOpen,
    LucideCompass,
    LucideHeart,
    LucideHourglass,
    LucidePlus,
    LucideRefreshCw,
    LucideRotateCcw,
    LucideSparkles,
    LucideStar,
    Button,
    NoticeView,
    LivingText,
    PartnerInvitationPanel,
    SanctuaryEmblem,
    SanctuaryHero,
    LivingMemoryWall,
    JourneyConstellation,
    CategoryFolios,
    TactileBookshelf,
    ScrollAwaken,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sanctuary-home">
      <div class="sanctuary-topbar" ocScrollAwaken>
        <div class="topbar-head">
          <oc-sanctuary-emblem kind="hearth" />
          <div class="topbar-copy">
            <oc-living-text
              tag="h1"
              class="home-heading"
              variant="display"
              reveal="curtain"
              [delayMs]="80"
              [durationMs]="1350"
              [text]="'workspace.homeTitle' | t"
            />
            <oc-living-text
              class="topbar-whisper"
              variant="handwritten"
              reveal="ink"
              [delayMs]="260"
              [durationMs]="1750"
              [text]="'workspace.sanctuaryWhisper' | t"
            />
          </div>
        </div>
        <button
          ocButton
          variant="secondary"
          class="twilight-refresh-btn"
          data-testid="dashboard-refresh"
          [loading]="refreshing()"
          (click)="refreshAll()"
        >
          <svg class="refresh-ic" lucideRefreshCw [size]="16" aria-hidden="true"></svg>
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
        <oc-sanctuary-hero
          ocScrollAwaken
          [space]="current"
          [photoUrl]="couplePhotoUrl()"
          [recordedDates]="recordedDates()"
          [nextDate]="nextDate()"
          [refreshPulse]="refreshPulse()"
        />

        @if (!current.active) {
          <oc-partner-invitation-panel
            ocScrollAwaken
            [active]="false"
            variant="twilight"
            (membershipChanged)="refreshAll()"
          />
        }
      }

      <!-- Living Signals Strip: Capsule Wax-Seal Beacon, Recovery Trust Notice & Discovery Dock -->
      <div class="signals-zone">
        @if (available()) {
          <a routerLink="/app/capsules" class="capsule-beacon" data-testid="capsule-ready-beacon">
            <span class="wax-seal-wrap" aria-hidden="true">
              <span class="wax-ripple"></span>
              <svg viewBox="0 0 48 48" class="wax-svg">
                <circle cx="24" cy="24" r="20" fill="#7c3aed" stroke="#fde68a" stroke-width="1.6" />
                <circle
                  cx="24"
                  cy="24"
                  r="14.5"
                  fill="none"
                  stroke="rgba(253,230,138,0.65)"
                  stroke-width="1.1"
                  stroke-dasharray="3 2"
                />
                <path
                  d="M24 17 L26.2 21.4 L31 22.1 L27.5 25.5 L28.4 30.3 L24 28 L19.6 30.3 L20.5 25.5 L17 22.1 L21.8 21.4 Z"
                  fill="#fde68a"
                />
              </svg>
            </span>
            <span class="beacon-text">
              <strong>{{ 'workspace.capsuleReadyTitle' | t }}</strong>
              <span>{{ 'workspace.capsuleReadyLead' | t }}</span>
            </span>
            <span class="beacon-cta">{{ 'workspace.capsuleReadyAction' | t }}</span>
          </a>
        }

        @if (requested()) {
          <a
            routerLink="/app/recovery"
            class="recovery-beacon"
            data-testid="recovery-pending-beacon"
          >
            <span class="recovery-icon" aria-hidden="true">
              <svg lucideRotateCcw [size]="20"></svg>
            </span>
            <span class="beacon-text">
              <strong>{{ 'workspace.recoveryPendingTitle' | t }}</strong>
            </span>
            <span class="recovery-cta">{{ 'workspace.recoveryPendingAction' | t }}</span>
          </a>
        }

        <nav class="discovery-dock" [attr.aria-label]="'workspace.quickLinksLabel' | t">
          <a class="dock-pill" routerLink="/app/memories" [queryParams]="{ favorite: 'personal' }">
            <svg lucideStar [size]="15" aria-hidden="true"></svg>
            <span>{{ 'memories.mine' | t }}</span>
          </a>
          <a class="dock-pill" routerLink="/app/memories" [queryParams]="{ favorite: 'shared' }">
            <svg lucideHeart [size]="15" aria-hidden="true"></svg>
            <span>{{ 'memories.shared' | t }}</span>
          </a>
          <a class="dock-pill accent" routerLink="/app/memories" [queryParams]="{ view: 'book' }">
            <svg lucideBookOpen [size]="15" aria-hidden="true"></svg>
            <span>{{ 'memories.reader' | t }}</span>
          </a>
          <a class="dock-pill" routerLink="/app/journey">
            <svg lucideCompass [size]="15" aria-hidden="true"></svg>
            <span>{{ 'memories.journey' | t }}</span>
          </a>
          <a class="dock-pill" routerLink="/app/notifications">
            <svg lucideBell [size]="15" aria-hidden="true"></svg>
            <span>{{ 'memories.inbox' | t }}</span>
          </a>
          <a class="dock-pill" routerLink="/app/capsules">
            <svg lucideHourglass [size]="15" aria-hidden="true"></svg>
            <span>
              {{ 'memories.capsules' | t }}
              @if (available()) {
                · {{ 'memories.available' | t }}
              }
            </span>
          </a>
          @if (space()?.active) {
            <a class="dock-pill" routerLink="/app/capsules/new">
              <svg lucidePlus [size]="15" aria-hidden="true"></svg>
              <span>{{ 'memories.newCapsule' | t }}</span>
            </a>
          }
          <a class="dock-pill" routerLink="/app/recovery">
            <svg lucideSparkles [size]="15" aria-hidden="true"></svg>
            <span>
              {{ 'memories.recovery' | t }}
              @if (requested()) {
                · {{ 'memories.approval' | t }}
              }
            </span>
          </a>
        </nav>
      </div>

      <!-- Photo-First Interactive Living Memory Spotlight & Prints -->
      <oc-living-memory-wall
        ocScrollAwaken
        [memories]="memories()"
        [loading]="memoriesLoading()"
        [error]="memoriesError()"
        [photoUrls]="photoUrls()"
        (openMemory)="openMemory($event)"
        (retry)="loadMemories()"
      />

      <!-- Interactive Journey Constellation & On This Day Time-Echo -->
      <oc-journey-constellation
        ocScrollAwaken
        [stats]="stats()"
        [visibleCategoriesCount]="visibleCategoriesCount()"
        [onThisDay]="onThisDay()"
        [loading]="journeyLoading()"
        [error]="journeyError()"
        [photoUrls]="photoUrls()"
        (openMemory)="openMemory($event)"
        (retry)="loadJourney()"
      />

      <!-- Archival Category Folios -->
      <oc-category-folios
        ocScrollAwaken
        [categories]="featuredCategories()"
        [loading]="categoriesLoading()"
        [error]="categoriesError()"
        [previews]="categoryPreviews()"
        (openCategory)="openCategory($event)"
        (retry)="loadCategories()"
      />

      <!-- Tactile 3D Velvet Bookshelf -->
      <oc-tactile-bookshelf
        ocScrollAwaken
        [books]="books()"
        [loading]="booksLoading()"
        [error]="booksError()"
        [photoUrls]="photoUrls()"
        (openBook)="openBook($event)"
        (retry)="loadBooks()"
      />
    </div>
  `,
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage implements OnInit, OnDestroy {
  private readonly session = inject(SessionCoordinator);
  private readonly workspace = inject(WorkspaceDomain);
  private readonly categoriesDomain = inject(CategoriesDomain);
  private readonly media = inject(MediaDomain);
  private readonly lifecycle = inject(Lifecycle);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly library = inject(MemoriesDomain);
  private readonly live = inject(LiveResource);

  protected readonly space = this.session.space;
  protected readonly welcomeBanner = signal(this.consumeWelcomeBanner());
  protected readonly refreshing = signal(false);
  protected readonly refreshPulse = signal(false);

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

  protected readonly available = signal(false);
  protected readonly requested = signal(false);

  protected readonly visibleCategoriesCount = computed(
    () => this.categories().filter((c) => !c.hidden).length,
  );
  protected readonly featuredCategories = computed(() =>
    this.categories()
      .filter((c) => !c.hidden)
      .slice(0, 6),
  );

  protected readonly photoUrls = signal<Readonly<Record<string, string>>>({});
  protected readonly categoryPreviews = computed<Readonly<Record<string, string>>>(() => {
    const map: Record<string, string> = {};
    const urls = this.photoUrls();
    const fallback = this.defaultCategoryImageUrl();
    for (const cat of this.featuredCategories()) {
      const direct = cat.image ? urls[cat.image] : undefined;
      if (direct) {
        map[cat.id] = direct;
        continue;
      }
      if (cat.representative && cat.representative.startsWith('data:image/png;base64,')) {
        const artwork = this.categoriesDomain.resolveInlineArtwork(cat.representative);
        if (artwork) {
          map[cat.id] = artwork;
          continue;
        }
      }
      if (fallback) map[cat.id] = fallback;
    }
    return map;
  });

  private readonly mediaHandles = new Map<string, PrivateMediaHandle>();
  private readonly pendingMediaIds = new Set<string>();
  private readonly subs = new Set<Subscription>();
  private onThisDayLoading = false;
  private couplePhotoHandle?: PrivateMediaHandle;
  private couplePhotoSub?: Subscription;
  private loadedCouplePhotoId = '';
  private unregisterLifecycle?: () => void;
  private pulseTimer?: ReturnType<typeof setTimeout>;

  private readonly snapshots = new PrivateRequests(() => {
    this.available.set(false);
    this.requested.set(false);
  });

  protected readonly recordedDates = computed<readonly RecordedDateItem[]>(() => {
    const current = this.space();
    if (!current) return [];
    const entries: readonly [string, string, string | null][] = [
      ['since', this.i18n.t('workspace.sinceLabel'), current.since],
      ['engagement', this.i18n.t('workspace.engagementLabel'), current.engagement],
      ['wedding', this.i18n.t('workspace.weddingLabel'), current.wedding],
      ['special', this.i18n.t('workspace.specialDateLabel'), current.specialDate],
    ];
    return entries
      .filter((entry): entry is [string, string, string] => !!entry[2])
      .map(([id, label, value]) => ({
        id,
        label,
        formatted: this.formatCivil(value),
      }));
  });

  protected readonly nextDate = computed<UpcomingMilestone | null>(() => {
    const s = this.space();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: this.i18n.zone(),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const part = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const today = part('year') + '-' + part('month') + '-' + part('day');
    const dates: { mode: UpcomingMilestone['mode']; day: string }[] = [];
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
    const chosen = dates.sort((a, b) => a.day.localeCompare(b.day))[0];
    if (!chosen) return null;
    return {
      mode: chosen.mode,
      day: chosen.day,
      formatted: this.formatCivil(chosen.day),
      daysUntil: civilDaysBetween(today, chosen.day),
    };
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.pulseTimer) clearTimeout(this.pulseTimer);
    });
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

    effect(() => {
      if (this.live.revision()) untracked(() => this.loadSections());
    });
  }

  ngOnInit() {
    this.loadSections();
  }

  protected openBook(id: string) {
    void this.router.navigate(['/app/books', id]);
  }

  protected openMemory(id: string): void {
    void this.router.navigate(['/app/memories', id]);
  }

  protected openCategory(id: string): void {
    void this.router.navigate(['/app/memories'], { queryParams: { category: id } });
  }

  protected async refreshAll() {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    try {
      await this.session.revalidate();
      this.loadSections();
      if (this.space()) {
        this.triggerRefreshPulse();
        this.toast.show({
          key: 'workspace-refresh',
          kind: 'info',
          text: this.i18n.t('workspace.refreshedNotice'),
          durationMs: 2800,
        });
      }
    } finally {
      this.refreshing.set(false);
    }
  }

  private triggerRefreshPulse() {
    this.refreshPulse.set(false);
    if (this.pulseTimer) clearTimeout(this.pulseTimer);
    queueMicrotask(() => {
      this.refreshPulse.set(true);
      this.pulseTimer = setTimeout(() => this.refreshPulse.set(false), 820);
    });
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

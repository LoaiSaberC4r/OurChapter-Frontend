import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { LucideGlobe } from '@lucide/angular';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { BookSwipe } from '@shared/motion/book-swipe';
import { MotionPreferencesService } from '@shared/motion/motion';
import { AuthBookStateService, type AuthChapter } from './auth-book.state';
import { BookArtwork } from './book-artwork';
import { BookEmotionalPage } from './book-emotional-page';
import { PageCurlCanvas } from './page-curl';

const MOBILE_SUBTITLE: Record<AuthChapter, MessageKey> = {
  login: 'auth.chapterLoginQuote',
  register: 'auth.chapterRegisterQuote',
  forgot: 'auth.chapterForgotQuote',
  reset: 'auth.chapterResetQuote',
  verify: 'auth.chapterVerifyQuote',
  twofa: 'auth.chapterTwoFactorQuote',
};

const CHAPTER_BADGE: Record<AuthChapter, MessageKey> = {
  login: 'auth.chapterLoginBadge',
  register: 'auth.chapterRegisterBadge',
  forgot: 'auth.chapterForgotBadge',
  reset: 'auth.chapterResetBadge',
  verify: 'auth.chapterVerifyBadge',
  twofa: 'auth.chapterTwoFactorBadge',
};

@Component({
  selector: 'oc-living-book-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    LucideGlobe,
    TranslatePipe,
    BookArtwork,
    BookEmotionalPage,
    PageCurlCanvas,
    BookSwipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'oc-book-stage',
    '[attr.data-mood]': 'book.mood()',
    '[attr.data-world]': 'book.worldTransition()',
    '[style.--oc-lx]': 'lightX() + "%"',
    '[style.--oc-ly]': 'lightY() + "%"',
    '[style.--oc-px]': 'pointerX()',
    '[style.--oc-py]': 'pointerY()',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerleave)': 'onPointerLeave()',
  },
  template: `
    <a class="oc-skip" href="#main">{{ 'common.skip' | t }}</a>

    @if (motion.ambientActive()) {
      <div class="oc-book-motes" aria-hidden="true">
        <span class="oc-mote oc-mote-1"></span>
        <span class="oc-mote oc-mote-2"></span>
        <span class="oc-mote oc-mote-3"></span>
        <span class="oc-mote oc-mote-4"></span>
        <span class="oc-mote oc-mote-5"></span>
        <span class="oc-mote oc-mote-6"></span>
        <span class="oc-mote oc-mote-7"></span>
        <span class="oc-mote oc-mote-8"></span>
      </div>
    }

    <header class="oc-book-topbar">
      <a class="oc-book-home-link" routerLink="/">
        <oc-book-artwork kind="crest" />
        <span class="oc-book-wordmark">{{ 'common.title' | t }}</span>
      </a>
      <div class="oc-book-topbar-actions">
        @if (!book.awakened() && !motion.reduced()) {
          <button
            type="button"
            class="oc-book-skip-intro"
            data-testid="auth-skip-awakening"
            (click)="skipAwakening()"
          >
            {{ 'auth.skipAwakening' | t }}
          </button>
        }
        <button
          class="oc-btn ghost"
          type="button"
          data-testid="language"
          [attr.aria-label]="'common.switchLabel' | t"
          (click)="i18n.toggle()"
        >
          <svg lucideGlobe [size]="19" aria-hidden="true"></svg>
          <bdi [attr.lang]="i18n.locale() === 'ar' ? 'en' : 'ar'">{{ 'common.switch' | t }}</bdi>
        </button>
      </div>
    </header>

    <div class="oc-book-scene">
      <div
        class="oc-book-assembly"
        [class.is-awakening]="awakeningActive()"
        [class.is-open]="!awakeningActive()"
        [class.is-entering-world]="book.worldTransition() === 'member'"
        data-testid="living-book"
      >
        <div class="oc-book-shadow" aria-hidden="true"></div>
        <div class="oc-book-hardcover" aria-hidden="true"></div>
        <div class="oc-book-ribbon" [class.is-settling]="ribbonSettling()" aria-hidden="true"></div>

        @if (awakeningActive()) {
          <div class="oc-book-cover-flap" aria-hidden="true">
            <div class="oc-cover-face">
              <oc-book-artwork kind="crest" />
              <span class="oc-cover-foil">{{ 'common.title' | t }}</span>
              <span class="oc-cover-subtitle">{{ 'auth.openingChapterTagline' | t }}</span>
            </div>
          </div>
        }

        <div
          class="oc-paper-stack"
          ocBookSwipe
          (swipeNext)="turnCorner()"
          (swipePrev)="turnCorner()"
        >
          @if (motion.ambientActive()) {
            <div class="oc-paper-ambient-sheen" aria-hidden="true"></div>
          }
          @if (sweepActive()) {
            <div class="oc-paper-sweep" aria-hidden="true"></div>
          }
          <div class="oc-book-spine" aria-hidden="true"></div>

          <!-- Compact Mobile Pocket Journal Header (visible < 1024px) -->
          <div class="oc-mobile-journal-banner">
            <div class="oc-mobile-journal-top">
              <span class="oc-mobile-chapter-pill">{{ chapterBadge() | t }}</span>
              <span class="oc-mobile-private">{{ 'auth.bookPrivateNote' | t }}</span>
            </div>
            <p class="oc-mobile-whisper">{{ mobileQuote() | t }}</p>
          </div>

          <div class="oc-book-spread">
            <aside
              class="oc-page-surface oc-page-emotional"
              [attr.aria-label]="'auth.emotionalPageLabel' | t"
            >
              <oc-book-emotional-page />
            </aside>

            <main id="main" tabindex="-1" class="oc-page-surface oc-page-functional">
              <router-outlet />
            </main>
          </div>

          <button
            type="button"
            class="oc-page-corner"
            data-testid="auth-page-corner"
            [attr.aria-label]="cornerLabel() | t"
            [attr.title]="cornerLabel() | t"
            (click)="turnCorner()"
          >
            <span class="oc-corner-fold" aria-hidden="true"></span>
          </button>

          <oc-page-curl />
        </div>
      </div>
    </div>

    @if (book.worldTransition() === 'member') {
      <div class="oc-world-veil" role="status" aria-live="polite">
        <div class="oc-world-card">
          <oc-book-artwork kind="crest" />
          <p>{{ 'auth.enteringWorldMessage' | t }}</p>
        </div>
      </div>
    }
  `,
})
export class LivingBookShell implements OnInit {
  protected readonly book = inject(AuthBookStateService);
  protected readonly motion = inject(MotionPreferencesService);
  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly lightX = signal(72);
  protected readonly lightY = signal(24);
  protected readonly pointerX = signal(0);
  protected readonly pointerY = signal(0);
  protected readonly awakeningActive = signal(false);
  protected readonly ribbonSettling = signal(false);
  protected readonly sweepActive = signal(false);

  protected readonly chapterBadge = computed(() => CHAPTER_BADGE[this.book.chapter()]);
  protected readonly mobileQuote = computed(() => MOBILE_SUBTITLE[this.book.chapter()]);
  protected readonly cornerLabel = computed<MessageKey>(() =>
    this.book.chapter() === 'login' ? 'auth.turnToRegister' : 'auth.turnToLogin',
  );

  private timers: ReturnType<typeof setTimeout>[] = [];

  ngOnInit() {
    this.destroyRef.onDestroy(() => {
      for (const timer of this.timers) clearTimeout(timer);
      this.timers = [];
    });

    if (this.motion.reduced() || this.book.awakened()) {
      this.book.markAwakened();
      return;
    }

    // Play non-blocking decorative hardcover swing on initial entry (interruptible immediately).
    this.awakeningActive.set(true);
    this.timers.push(
      setTimeout(() => {
        this.awakeningActive.set(false);
        this.book.markAwakened();
        this.ribbonSettling.set(true);
        this.triggerSweep();
        this.timers.push(setTimeout(() => this.ribbonSettling.set(false), 1200));
      }, 650),
    );
  }

  protected skipAwakening() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers = [];
    this.awakeningActive.set(false);
    this.book.markAwakened();
  }

  protected turnCorner() {
    const nextRoute = this.book.chapter() === 'login' ? '/auth/register' : '/auth/login';
    void this.router.navigate([nextRoute]);
  }

  protected onPointerMove(event: PointerEvent) {
    if (
      !this.motion.ambientActive() ||
      event.pointerType !== 'mouse' ||
      typeof window === 'undefined' ||
      !window.innerWidth
    ) {
      return;
    }
    const rx = event.clientX / window.innerWidth;
    const ry = event.clientY / window.innerHeight;
    this.lightX.set(Math.round(rx * 100));
    this.lightY.set(Math.round(ry * 100));
    this.pointerX.set(Math.round((rx - 0.5) * 200) / 100);
    this.pointerY.set(Math.round((ry - 0.5) * 200) / 100);
  }

  protected onPointerLeave() {
    this.pointerX.set(0);
    this.pointerY.set(0);
  }

  private triggerSweep() {
    if (this.motion.reduced()) return;
    this.sweepActive.set(true);
    this.timers.push(setTimeout(() => this.sweepActive.set(false), 1100));
  }
}

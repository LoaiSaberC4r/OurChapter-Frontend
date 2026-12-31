import { DOCUMENT } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavigationResolver } from '@core/auth/navigation-resolver';
import { AdminPermissionsService } from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { MotionPreferencesService } from '@shared/motion/motion';
import { LivingText } from '@shared/typography/living-text';
import { LandingBookSection } from './landing-book';
import { LandingCapsuleSection } from './landing-capsule';
import { LandingSanctuarySection } from './landing-sanctuary';
import { LandingTimelineSection } from './landing-timeline';

interface Mote {
  x: number;
  y: number;
  r: number;
  depth: number;
  vx: number;
  vy: number;
  phase: number;
  warm: boolean;
}

type MoodTuple = readonly [number, number, number, number, number, number];

const CHAPTER_KEYS = [
  'common.landingChapter0',
  'common.landingChapter1',
  'common.landingChapter2',
  'common.landingChapter3',
  'common.landingChapter4',
] as const satisfies readonly MessageKey[];

const FIRST_CHAPTER_KEY: MessageKey = CHAPTER_KEYS[0];

const DEFAULT_MOOD: MoodTuple = [124, 58, 237, 67, 56, 202];

const CHAPTER_MOODS: readonly MoodTuple[] = [
  DEFAULT_MOOD,
  [192, 112, 134, 99, 102, 241],
  [165, 180, 252, 124, 58, 237],
  [139, 92, 246, 56, 48, 148],
  [99, 102, 241, 41, 36, 73],
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

@Component({
  selector: 'oc-landing',
  imports: [
    RouterLink,
    TranslatePipe,
    LivingText,
    LandingTimelineSection,
    LandingBookSection,
    LandingCapsuleSection,
    LandingSanctuarySection,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'oc-landing-host',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerleave)': 'onPointerLeave()',
  },
  template: `
    <div #atmosphere class="land-atmosphere" aria-hidden="true"></div>
    <canvas #motesCanvas class="land-motes" aria-hidden="true"></canvas>
    <div #filament class="land-filament" aria-hidden="true"></div>

    <!-- SECTION 1: THE LUMINOUS THRESHOLD (HERO) -->
    <section #heroSec class="land-hero" aria-labelledby="headline">
      <div class="land-hero-grid">
        <div class="land-hero-copy">
          <div class="land-badge">
            <span class="land-badge-dot" aria-hidden="true"></span>
            <span>{{ 'common.landingHeroBadge' | t }}</span>
          </div>

          <h1 id="headline">
            {{ 'common.headline' | t }}
            <span>{{ 'common.headlineEnd' | t }}</span>
          </h1>

          <oc-living-text
            class="land-manifesto"
            [text]="'common.landingManifesto' | t"
            variant="handwritten"
            reveal="ink"
            [delayMs]="120"
          />

          <p class="land-intro">{{ 'common.intro' | t }}</p>

          <div class="land-cta-row">
            @if (authenticatedRoute(); as destination) {
              <a [routerLink]="destination" class="land-btn-primary">
                {{ (isAdminOnly() ? 'auth.continueToAdmin' : 'auth.continueToSpace') | t }}
              </a>
            } @else {
              <a routerLink="/auth/register" class="land-btn-primary">
                {{ 'auth.createAccount' | t }}
              </a>
              <a routerLink="/auth/login" class="land-btn-ghost">
                {{ 'auth.signIn' | t }}
              </a>
            }
          </div>

          <nav class="land-cues" [attr.aria-label]="'common.landingNavLabel' | t">
            <a href="#timeline-section">{{ 'common.landingCueTimeline' | t }}</a>
            <span aria-hidden="true">·</span>
            <a href="#book-section">{{ 'common.landingCueBook' | t }}</a>
            <span aria-hidden="true">·</span>
            <a href="#capsule-section">{{ 'common.landingCueCapsule' | t }}</a>
          </nav>
        </div>

        <div class="land-hero-visual">
          <div class="land-tilt-stage">
            <div #heroAura class="land-hero-aura" aria-hidden="true"></div>

            <div #heroTiltCard class="land-hero-frame">
              <div #heroSheen class="land-sheen" aria-hidden="true"></div>

              <div class="land-prints-grid">
                <figure #heroPrint1 class="land-print land-print-one">
                  <img
                    src="assets/auth/memory-sunset.webp"
                    [alt]="'common.landingHeroPhoto1Alt' | t"
                    width="360"
                    height="270"
                    fetchpriority="high"
                    decoding="async"
                  />
                  <figcaption>
                    <span class="land-print-hand">{{ 'common.landingHeroPhoto1Caption' | t }}</span>
                    <span class="land-print-date" dir="ltr">{{ 'common.landingTl0Iso' | t }}</span>
                  </figcaption>
                </figure>

                <figure #heroPrint2 class="land-print land-print-two">
                  <img
                    src="assets/auth/memory-morning.webp"
                    [alt]="'common.landingHeroPhoto2Alt' | t"
                    width="360"
                    height="270"
                    decoding="async"
                  />
                  <figcaption>
                    <span class="land-print-hand">{{ 'common.landingHeroPhoto2Caption' | t }}</span>
                    <span class="land-print-date" dir="ltr">{{ 'common.landingTl1Iso' | t }}</span>
                  </figcaption>
                </figure>
              </div>

              <div class="land-hero-whisper-bar">
                <span class="land-whisper-pill">
                  <span class="land-whisper-dot" aria-hidden="true"></span>
                  <span>{{ 'common.landingHeroOnThisDay' | t }}</span>
                </span>
                <span class="land-whisper-tag">{{ 'common.landingHeroChapterTag' | t }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- SECTION 2: INTERACTIVE LIVING TIMELINE -->
    <section
      #timelineSec
      id="timeline-section"
      class="land-section"
      aria-labelledby="timeline-heading"
    >
      <oc-landing-timeline [scrollProgress]="timelineProgress()" [reduced]="motion.reduced()" />
    </section>

    <!-- SECTION 3: INTERACTIVE MEMORY BOOK CREATION & PAGE TURN -->
    <section
      #bookSec
      id="book-section"
      class="land-section land-section-tinted"
      aria-labelledby="book-heading"
    >
      <oc-landing-book [scrollProgress]="bookProgress()" [reduced]="motion.reduced()" />
    </section>

    <!-- SECTION 4: INTERACTIVE WAX-SEAL TIME CAPSULE -->
    <section
      #capsuleSec
      id="capsule-section"
      class="land-section"
      aria-labelledby="capsule-heading"
    >
      <oc-landing-capsule [scrollProgress]="capsuleProgress()" [reduced]="motion.reduced()" />
    </section>

    <!-- SECTION 5: PRIVATE SANCTUARY & BRIDGE TO THE OPENING CHAPTER -->
    <section
      #sanctuarySec
      id="sanctuary-section"
      class="land-section land-section-closing"
      aria-labelledby="sanctuary-heading"
    >
      <oc-landing-sanctuary
        [authenticatedRoute]="authenticatedRoute()"
        [isAdminOnly]="isAdminOnly()"
      />
    </section>

    <div class="land-chapter-pill" aria-hidden="true">
      <span class="land-chapter-dot"></span>
      <span>{{ activeChapterKey() | t }}</span>
    </div>
  `,
  styleUrl: './landing.scss',
})
export class LandingPage implements AfterViewInit {
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly resolver = inject(NavigationResolver);
  protected readonly motion = inject(MotionPreferencesService);

  private readonly atmosphereRef = viewChild<ElementRef<HTMLDivElement>>('atmosphere');
  private readonly motesRef = viewChild<ElementRef<HTMLCanvasElement>>('motesCanvas');
  private readonly filamentRef = viewChild<ElementRef<HTMLDivElement>>('filament');
  private readonly heroTiltRef = viewChild<ElementRef<HTMLDivElement>>('heroTiltCard');
  private readonly heroSheenRef = viewChild<ElementRef<HTMLDivElement>>('heroSheen');
  private readonly heroPrint1Ref = viewChild<ElementRef<HTMLElement>>('heroPrint1');
  private readonly heroPrint2Ref = viewChild<ElementRef<HTMLElement>>('heroPrint2');
  private readonly heroAuraRef = viewChild<ElementRef<HTMLDivElement>>('heroAura');

  private readonly heroSecRef = viewChild<ElementRef<HTMLElement>>('heroSec');
  private readonly timelineSecRef = viewChild<ElementRef<HTMLElement>>('timelineSec');
  private readonly bookSecRef = viewChild<ElementRef<HTMLElement>>('bookSec');
  private readonly capsuleSecRef = viewChild<ElementRef<HTMLElement>>('capsuleSec');
  private readonly sanctuarySecRef = viewChild<ElementRef<HTMLElement>>('sanctuarySec');

  protected readonly isAdminOnly = computed(
    () => this.permissions.isAdmin() && this.session.membership().kind === 'unpaired',
  );
  protected readonly authenticatedRoute = computed(() => {
    const member = this.session.membership();
    return 'user' in member ? this.resolver.syncLandingRoute() : null;
  });

  protected readonly timelineProgress = signal(0.25);
  protected readonly bookProgress = signal(0.5);
  protected readonly capsuleProgress = signal(0.5);
  protected readonly activeChapter = signal(0);
  protected readonly activeChapterKey = computed<MessageKey>(
    () => CHAPTER_KEYS[this.activeChapter()] ?? FIRST_CHAPTER_KEY,
  );

  private viewReady = false;
  private cancelLoop: (() => void) | null = null;
  private motes: Mote[] = [];
  private moodCur: [number, number, number, number, number, number] = [...DEFAULT_MOOD];
  private lastScrollY = 0;
  private scrollVelocity = 0;
  private readonly pointer = {
    tx: 0,
    ty: 0,
    cx: 0,
    cy: 0,
    lx: 72,
    ly: 18,
    tLx: 72,
    tLy: 18,
    overHero: false,
  };

  constructor() {
    effect(() => {
      const ambient = this.motion.ambientActive();
      if (!this.viewReady) return;
      if (ambient) {
        this.startAnimationLoop();
      } else {
        this.stopAnimationLoop();
        this.resetDynamicTransforms();
      }
    });
  }

  ngAfterViewInit() {
    this.viewReady = true;
    const win = this.doc.defaultView;
    if (!win) return;

    this.lastScrollY = win.scrollY;
    this.initMotes(win);
    this.syncScrollMetrics(win);

    const onResize = () => {
      this.initMotes(win);
      this.syncScrollMetrics(win);
    };
    const onScroll = () => {
      if (!this.motion.ambientActive()) {
        this.syncScrollMetrics(win);
      }
    };

    win.addEventListener('resize', onResize, { passive: true });
    win.addEventListener('scroll', onScroll, { passive: true });
    this.destroyRef.onDestroy(() => {
      win.removeEventListener('resize', onResize);
      win.removeEventListener('scroll', onScroll);
      this.stopAnimationLoop();
    });

    if (this.motion.ambientActive()) {
      this.startAnimationLoop();
    } else {
      this.resetDynamicTransforms();
    }
  }

  protected onPointerMove(event: PointerEvent) {
    if (!this.motion.ambientActive() || event.pointerType !== 'mouse') return;
    const win = this.doc.defaultView;
    if (!win || !win.innerWidth || !win.innerHeight) return;

    this.pointer.tLx = Math.max(12, Math.min(88, (event.clientX / win.innerWidth) * 100));
    this.pointer.tLy = Math.max(8, Math.min(72, (event.clientY / win.innerHeight) * 100));

    const card = this.heroTiltRef()?.nativeElement;
    const sheen = this.heroSheenRef()?.nativeElement;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const near =
      event.clientX >= rect.left - 80 &&
      event.clientX <= rect.right + 80 &&
      event.clientY >= rect.top - 80 &&
      event.clientY <= rect.bottom + 80;
    if (near && rect.width > 0 && rect.height > 0) {
      this.pointer.overHero = true;
      const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
      const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
      this.pointer.tx = nx;
      this.pointer.ty = ny;
      if (sheen) {
        sheen.style.setProperty('--sheen-x', `${(((nx + 1) / 2) * 100).toFixed(1)}%`);
        sheen.style.setProperty('--sheen-y', `${(((ny + 1) / 2) * 100).toFixed(1)}%`);
      }
    } else {
      this.pointer.overHero = false;
      this.pointer.tx = 0;
      this.pointer.ty = 0;
    }
  }

  protected onPointerLeave() {
    this.pointer.overHero = false;
    this.pointer.tx = 0;
    this.pointer.ty = 0;
  }

  private startAnimationLoop() {
    if (this.cancelLoop) return;
    const win = this.doc.defaultView;
    if (!win) return;

    this.cancelLoop = this.motion.scheduleFrameLoop(this.destroyRef, (now) => {
      const y = win.scrollY;
      this.scrollVelocity = this.scrollVelocity * 0.85 + (y - this.lastScrollY) * 0.15;
      this.lastScrollY = y;

      const docProg = this.syncScrollMetrics(win);
      this.updateAtmosphereAndHero(win, docProg);
      this.drawMotes(win, now);
      return true;
    });
  }

  private stopAnimationLoop() {
    this.cancelLoop?.();
    this.cancelLoop = null;
    const canvas = this.motesRef()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  private resetDynamicTransforms() {
    const heroCard = this.heroTiltRef()?.nativeElement;
    const p1 = this.heroPrint1Ref()?.nativeElement;
    const p2 = this.heroPrint2Ref()?.nativeElement;
    const aura = this.heroAuraRef()?.nativeElement;
    if (heroCard) heroCard.style.transform = '';
    if (p1) p1.style.transform = '';
    if (p2) p2.style.transform = '';
    if (aura) aura.style.transform = '';
    this.timelineProgress.set(1);
    this.bookProgress.set(0.5);
    this.capsuleProgress.set(0.5);
  }

  private sectionProgress(el: HTMLElement | undefined, vh: number): number {
    if (!el) return 0.5;
    const rect = el.getBoundingClientRect();
    return clamp01((vh - rect.top) / Math.max(1, vh + rect.height));
  }

  private syncScrollMetrics(win: Window): number {
    const vh = Math.max(win.innerHeight, 1);
    const maxScroll = Math.max(1, this.doc.documentElement.scrollHeight - vh);
    const docProg = clamp01(win.scrollY / maxScroll);

    const fil = this.filamentRef()?.nativeElement;
    if (fil) fil.style.transform = `scaleX(${docProg.toFixed(4)})`;

    const tlP =
      Math.round(this.sectionProgress(this.timelineSecRef()?.nativeElement, vh) * 100) / 100;
    if (tlP !== this.timelineProgress()) this.timelineProgress.set(tlP);

    const bkP = Math.round(this.sectionProgress(this.bookSecRef()?.nativeElement, vh) * 100) / 100;
    if (bkP !== this.bookProgress()) this.bookProgress.set(bkP);

    const capP =
      Math.round(this.sectionProgress(this.capsuleSecRef()?.nativeElement, vh) * 100) / 100;
    if (capP !== this.capsuleProgress()) this.capsuleProgress.set(capP);

    const midY = vh * 0.45;
    const secs = [
      this.heroSecRef()?.nativeElement,
      this.timelineSecRef()?.nativeElement,
      this.bookSecRef()?.nativeElement,
      this.capsuleSecRef()?.nativeElement,
      this.sanctuarySecRef()?.nativeElement,
    ];
    let found = 0;
    for (let i = 0; i < secs.length; i++) {
      const rect = secs[i]?.getBoundingClientRect();
      if (rect && rect.top <= midY && rect.bottom >= midY * 0.3) found = i;
    }
    if (found !== this.activeChapter()) this.activeChapter.set(found);

    return docProg;
  }

  private updateAtmosphereAndHero(win: Window, docProg: number) {
    const atm = this.atmosphereRef()?.nativeElement;
    const target = CHAPTER_MOODS[this.activeChapter()] ?? DEFAULT_MOOD;
    this.moodCur[0] += (target[0] - this.moodCur[0]) * 0.045;
    this.moodCur[1] += (target[1] - this.moodCur[1]) * 0.045;
    this.moodCur[2] += (target[2] - this.moodCur[2]) * 0.045;
    this.moodCur[3] += (target[3] - this.moodCur[3]) * 0.045;
    this.moodCur[4] += (target[4] - this.moodCur[4]) * 0.045;
    this.moodCur[5] += (target[5] - this.moodCur[5]) * 0.045;

    this.pointer.lx += (this.pointer.tLx - this.pointer.lx) * 0.07;
    const targetLy = this.pointer.overHero ? this.pointer.tLy : 16 + docProg * 46;
    this.pointer.ly += (targetLy - this.pointer.ly) * 0.07;

    if (atm) {
      atm.style.setProperty('--oc-mood-r', String(Math.round(this.moodCur[0])));
      atm.style.setProperty('--oc-mood-g', String(Math.round(this.moodCur[1])));
      atm.style.setProperty('--oc-mood-b', String(Math.round(this.moodCur[2])));
      atm.style.setProperty('--oc-mood2-r', String(Math.round(this.moodCur[3])));
      atm.style.setProperty('--oc-mood2-g', String(Math.round(this.moodCur[4])));
      atm.style.setProperty('--oc-mood2-b', String(Math.round(this.moodCur[5])));
      atm.style.setProperty('--oc-lx', `${this.pointer.lx.toFixed(1)}%`);
      atm.style.setProperty('--oc-ly', `${this.pointer.ly.toFixed(1)}%`);
    }

    this.pointer.cx += (this.pointer.tx - this.pointer.cx) * 0.09;
    this.pointer.cy += (this.pointer.ty - this.pointer.cy) * 0.09;
    const heroProg = clamp01(win.scrollY / Math.max(win.innerHeight * 0.85, 420));
    const rotY = this.pointer.cx * 5;
    const rotX = -this.pointer.cy * 5 + heroProg * 5.5;

    const heroCard = this.heroTiltRef()?.nativeElement;
    if (heroCard) {
      heroCard.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translate3d(0, ${(heroProg * -16).toFixed(1)}px, 0)`;
    }
    const p1 = this.heroPrint1Ref()?.nativeElement;
    if (p1) {
      p1.style.transform = `translate3d(${(heroProg * -10).toFixed(1)}px, ${(heroProg * -24).toFixed(1)}px, 20px) rotate(${(-2.4 - heroProg * 2.8).toFixed(2)}deg)`;
    }
    const p2 = this.heroPrint2Ref()?.nativeElement;
    if (p2) {
      p2.style.transform = `translate3d(${(heroProg * 12).toFixed(1)}px, ${(heroProg * 16).toFixed(1)}px, 14px) rotate(${(2.4 + heroProg * 3).toFixed(2)}deg)`;
    }
    const aura = this.heroAuraRef()?.nativeElement;
    if (aura) {
      aura.style.transform = `scale(${(1 + heroProg * 0.22).toFixed(3)})`;
    }
  }

  private initMotes(win: Window) {
    const canvas = this.motesRef()?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(win.devicePixelRatio || 1, 2);
    const w = Math.max(win.innerWidth, 1);
    const h = Math.max(win.innerHeight, 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = w < 640 ? 16 : 30;
    this.motes = Array.from({ length: count }, (_, i) => ({
      x: ((i * 73) % 97) * (w / 100),
      y: ((i * 41) % 97) * (h / 100),
      r: 1.2 + (i % 4) * 0.85,
      depth: 0.14 + (i % 5) * 0.13,
      vx: ((i % 3) - 1) * 0.12,
      vy: -0.09 - (i % 4) * 0.04,
      phase: i * 0.72,
      warm: i % 4 === 0,
    }));
  }

  private drawMotes(win: Window, now: number) {
    const canvas = this.motesRef()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const w = Math.max(win.innerWidth, 1);
    const h = Math.max(win.innerHeight, 1);
    ctx.clearRect(0, 0, w, h);

    for (const m of this.motes) {
      m.x += m.vx + Math.sin(now * 0.0006 + m.phase) * 0.14;
      m.y += m.vy - this.scrollVelocity * m.depth * 0.42;
      if (m.y < -12) m.y = h + 12;
      if (m.y > h + 12) m.y = -12;
      if (m.x < -12) m.x = w + 12;
      if (m.x > w + 12) m.x = -12;

      const twinkle = 0.24 + 0.54 * (0.5 + 0.5 * Math.sin(now * 0.0018 + m.phase));
      const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3.4);
      if (m.warm) {
        grad.addColorStop(0, `rgba(253, 230, 138, ${twinkle})`);
        grad.addColorStop(1, 'rgba(253, 230, 138, 0)');
      } else {
        grad.addColorStop(0, `rgba(224, 231, 255, ${twinkle})`);
        grad.addColorStop(1, 'rgba(165, 180, 252, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

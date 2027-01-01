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
import { ScrollAwaken } from '@shared/motion/scroll-awaken';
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
  [212, 118, 142, 99, 102, 241],
  [165, 180, 252, 124, 58, 237],
  [147, 88, 248, 56, 48, 168],
  [99, 102, 241, 41, 36, 73],
];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const clamp01 = (v: number) => clamp(v, 0, 1);

@Component({
  selector: 'oc-landing',
  imports: [
    RouterLink,
    TranslatePipe,
    ScrollAwaken,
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
    <section #heroSec ocScrollAwaken class="land-hero" aria-labelledby="headline">
      <div class="land-hero-grid">
        <div #heroCopy class="land-hero-copy">
          <div class="land-badge land-enter land-enter-1">
            <span class="land-badge-dot" aria-hidden="true"></span>
            <span>{{ 'common.landingHeroBadge' | t }}</span>
          </div>

          <h1 #heroHeading id="headline" class="land-enter land-enter-2">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="curtain"
              [delayMs]="80"
              [durationMs]="1350"
              [text]="'common.headline' | t"
            />
            <span #heroHeadingEnd class="land-headline-end">
              <oc-living-text
                tag="span"
                variant="inherit"
                reveal="ink"
                [delayMs]="260"
                [durationMs]="1600"
                [text]="'common.headlineEnd' | t"
              />
            </span>
          </h1>

          <div #heroManifestoWrap>
            <oc-living-text
              class="land-manifesto"
              [text]="'common.landingManifesto' | t"
              variant="handwritten"
              reveal="ink"
              [delayMs]="420"
              [durationMs]="1850"
              [replayKey]="heroReplay()"
            />
          </div>

          <p #heroIntro class="land-intro land-enter land-enter-3">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="ink"
              [delayMs]="600"
              [durationMs]="1850"
              [text]="'common.intro' | t"
            />
          </p>

          <div class="land-cta-row land-enter land-enter-4">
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

          <nav
            class="land-cues land-enter land-enter-5"
            [attr.aria-label]="'common.landingNavLabel' | t"
          >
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
      ocScrollAwaken
      id="timeline-section"
      class="land-section"
      aria-labelledby="timeline-heading"
    >
      <oc-landing-timeline
        [scrollProgress]="timelineProgress()"
        [scrollOffset]="timelineOffset()"
        [inView]="timelineInView()"
        [replayKey]="timelineReplay()"
        [reduced]="motion.reduced()"
      />
    </section>

    <!-- SECTION 3: INTERACTIVE MEMORY BOOK CREATION & PAGE TURN -->
    <section
      #bookSec
      ocScrollAwaken
      id="book-section"
      class="land-section land-section-tinted"
      aria-labelledby="book-heading"
    >
      <oc-landing-book
        [scrollProgress]="bookProgress()"
        [scrollOffset]="bookOffset()"
        [inView]="bookInView()"
        [replayKey]="bookReplay()"
        [reduced]="motion.reduced()"
      />
    </section>

    <!-- SECTION 4: INTERACTIVE WAX-SEAL TIME CAPSULE -->
    <section
      #capsuleSec
      ocScrollAwaken
      id="capsule-section"
      class="land-section"
      aria-labelledby="capsule-heading"
    >
      <oc-landing-capsule
        [scrollProgress]="capsuleProgress()"
        [scrollOffset]="capsuleOffset()"
        [inView]="capsuleInView()"
        [replayKey]="capsuleReplay()"
        [reduced]="motion.reduced()"
      />
    </section>

    <!-- SECTION 5: PRIVATE SANCTUARY & BRIDGE TO THE OPENING CHAPTER -->
    <section
      #sanctuarySec
      ocScrollAwaken
      id="sanctuary-section"
      class="land-section land-section-closing"
      aria-labelledby="sanctuary-heading"
    >
      <oc-landing-sanctuary
        [authenticatedRoute]="authenticatedRoute()"
        [isAdminOnly]="isAdminOnly()"
        [scrollOffset]="sanctuaryOffset()"
        [inView]="sanctuaryInView()"
        [replayKey]="sanctuaryReplay()"
        [reduced]="motion.reduced()"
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
  private readonly heroHeadingRef = viewChild<ElementRef<HTMLElement>>('heroHeading');
  private readonly heroHeadingEndRef = viewChild<ElementRef<HTMLElement>>('heroHeadingEnd');
  private readonly heroManifestoRef = viewChild<ElementRef<HTMLElement>>('heroManifestoWrap');
  private readonly heroIntroRef = viewChild<ElementRef<HTMLElement>>('heroIntro');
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

  // Smooth-damped signed viewport center offsets (-1 below fold -> 0 centered -> +1 scrolled past)
  protected readonly timelineOffset = signal(-0.8);
  protected readonly bookOffset = signal(-0.8);
  protected readonly capsuleOffset = signal(-0.8);
  protected readonly sanctuaryOffset = signal(-0.8);

  // Bi-directional viewport arrival flags & replay counters for LivingText ink sweeps
  protected readonly heroReplay = signal(0);
  protected readonly timelineInView = signal(false);
  protected readonly timelineReplay = signal(0);
  protected readonly bookInView = signal(false);
  protected readonly bookReplay = signal(0);
  protected readonly capsuleInView = signal(false);
  protected readonly capsuleReplay = signal(0);
  protected readonly sanctuaryInView = signal(false);
  protected readonly sanctuaryReplay = signal(0);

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
  private smoothHeroProg = 0;
  private smoothOffsets = [0, -0.8, -0.8, -0.8, -0.8];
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
    this.smoothHeroProg = clamp01(win.scrollY / Math.max(win.innerHeight * 0.85, 420));
    this.initMotes(win);
    this.syncScrollMetrics(win, true);

    const onResize = () => {
      this.initMotes(win);
      this.syncScrollMetrics(win, true);
    };
    const onScroll = () => {
      if (!this.motion.ambientActive()) {
        this.syncScrollMetrics(win, true);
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

    this.pointer.tLx = clamp((event.clientX / win.innerWidth) * 100, 12, 88);
    this.pointer.tLy = clamp((event.clientY / win.innerHeight) * 100, 8, 72);

    const card = this.heroTiltRef()?.nativeElement;
    const sheen = this.heroSheenRef()?.nativeElement;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const near =
      event.clientX >= rect.left - 90 &&
      event.clientX <= rect.right + 90 &&
      event.clientY >= rect.top - 90 &&
      event.clientY <= rect.bottom + 90;
    if (near && rect.width > 0 && rect.height > 0) {
      this.pointer.overHero = true;
      const nx = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
      const ny = clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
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
      this.scrollVelocity = this.scrollVelocity * 0.84 + (y - this.lastScrollY) * 0.16;
      this.lastScrollY = y;
      const targetHeroProg = clamp01(y / Math.max(win.innerHeight * 0.85, 420));
      this.smoothHeroProg += (targetHeroProg - this.smoothHeroProg) * 0.2;

      const docProg = this.syncScrollMetrics(win, false);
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
    for (const ref of [
      this.heroHeadingRef,
      this.heroHeadingEndRef,
      this.heroManifestoRef,
      this.heroIntroRef,
      this.heroTiltRef,
      this.heroPrint1Ref,
      this.heroPrint2Ref,
      this.heroAuraRef,
    ]) {
      const el = ref()?.nativeElement;
      if (el) el.style.transform = '';
    }
    this.timelineProgress.set(1);
    this.bookProgress.set(0.5);
    this.capsuleProgress.set(0.5);
    this.timelineOffset.set(0);
    this.bookOffset.set(0);
    this.capsuleOffset.set(0);
    this.sanctuaryOffset.set(0);
    this.timelineInView.set(true);
    this.bookInView.set(true);
    this.capsuleInView.set(true);
    this.sanctuaryInView.set(true);
  }

  private sectionMetrics(el: HTMLElement | undefined, vh: number): { p: number; d: number } {
    if (!el) return { p: 0.5, d: 0 };
    const rect = el.getBoundingClientRect();
    const p = clamp01((vh - rect.top) / Math.max(1, vh + rect.height));
    // Signed distance from viewport center: -1 approaching from bottom, 0 centered, +1 scrolled above
    const centerY = rect.top + rect.height * 0.5;
    const d = clamp((vh * 0.5 - centerY) / Math.max(1, vh * 0.72), -1, 1);
    return { p, d };
  }

  private syncScrollMetrics(win: Window, instant: boolean): number {
    const vh = Math.max(win.innerHeight, 1);
    const maxScroll = Math.max(1, this.doc.documentElement.scrollHeight - vh);
    const docProg = clamp01(win.scrollY / maxScroll);

    const fil = this.filamentRef()?.nativeElement;
    if (fil) fil.style.transform = `scaleX(${docProg.toFixed(4)})`;

    const lerp = instant ? 1 : 0.16;

    const heroM = this.sectionMetrics(this.heroSecRef()?.nativeElement, vh);
    const tlM = this.sectionMetrics(this.timelineSecRef()?.nativeElement, vh);
    const bkM = this.sectionMetrics(this.bookSecRef()?.nativeElement, vh);
    const capM = this.sectionMetrics(this.capsuleSecRef()?.nativeElement, vh);
    const sancM = this.sectionMetrics(this.sanctuarySecRef()?.nativeElement, vh);

    const rawD = [heroM.d, tlM.d, bkM.d, capM.d, sancM.d];
    for (let i = 0; i < 5; i++) {
      const target = rawD[i] ?? 0;
      const prev = this.smoothOffsets[i] ?? 0;
      this.smoothOffsets[i] = prev + (target - prev) * lerp;
    }

    const round3 = (n: number) => Math.round(n * 1000) / 1000;
    const tlP = round3(tlM.p);
    if (tlP !== this.timelineProgress()) this.timelineProgress.set(tlP);
    const bkP = round3(bkM.p);
    if (bkP !== this.bookProgress()) this.bookProgress.set(bkP);
    const capP = round3(capM.p);
    if (capP !== this.capsuleProgress()) this.capsuleProgress.set(capP);

    const d1 = round3(this.smoothOffsets[1] ?? 0);
    if (d1 !== this.timelineOffset()) this.timelineOffset.set(d1);
    const d2 = round3(this.smoothOffsets[2] ?? 0);
    if (d2 !== this.bookOffset()) this.bookOffset.set(d2);
    const d3 = round3(this.smoothOffsets[3] ?? 0);
    if (d3 !== this.capsuleOffset()) this.capsuleOffset.set(d3);
    const d4 = round3(this.smoothOffsets[4] ?? 0);
    if (d4 !== this.sanctuaryOffset()) this.sanctuaryOffset.set(d4);

    // Bi-directional arrival triggers (re-arm cleanly when scrolled completely outside!)
    this.syncVisibility(tlM.p, this.timelineInView, this.timelineReplay);
    this.syncVisibility(bkM.p, this.bookInView, this.bookReplay);
    this.syncVisibility(capM.p, this.capsuleInView, this.capsuleReplay);
    this.syncVisibility(sancM.p, this.sanctuaryInView, this.sanctuaryReplay);

    const midY = vh * 0.48;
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
      if (rect && rect.top <= midY && rect.bottom >= midY * 0.25) found = i;
    }
    if (found !== this.activeChapter()) {
      const prevChapter = this.activeChapter();
      this.activeChapter.set(found);
      if (found === 0 && prevChapter > 0 && !this.motion.reduced()) {
        this.heroReplay.update((n) => n + 1);
      }
    }

    return docProg;
  }

  private syncVisibility(
    progress: number,
    inViewSig: ReturnType<typeof signal<boolean>>,
    replaySig: ReturnType<typeof signal<number>>,
  ) {
    if (this.motion.reduced()) {
      if (!inViewSig()) inViewSig.set(true);
      return;
    }
    const inside = progress > 0.04 && progress < 0.96;
    const completelyOut = progress <= 0.01 || progress >= 0.99;
    if (inside && !inViewSig()) {
      inViewSig.set(true);
      replaySig.update((n) => n + 1);
    } else if (completelyOut && inViewSig()) {
      inViewSig.set(false);
    }
  }

  private updateAtmosphereAndHero(win: Window, docProg: number) {
    const atm = this.atmosphereRef()?.nativeElement;
    const target = CHAPTER_MOODS[this.activeChapter()] ?? DEFAULT_MOOD;
    this.moodCur[0] += (target[0] - this.moodCur[0]) * 0.055;
    this.moodCur[1] += (target[1] - this.moodCur[1]) * 0.055;
    this.moodCur[2] += (target[2] - this.moodCur[2]) * 0.055;
    this.moodCur[3] += (target[3] - this.moodCur[3]) * 0.055;
    this.moodCur[4] += (target[4] - this.moodCur[4]) * 0.055;
    this.moodCur[5] += (target[5] - this.moodCur[5]) * 0.055;

    this.pointer.lx += (this.pointer.tLx - this.pointer.lx) * 0.08;
    const targetLy = this.pointer.overHero ? this.pointer.tLy : 14 + docProg * 56;
    this.pointer.ly += (targetLy - this.pointer.ly) * 0.08;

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

    this.pointer.cx += (this.pointer.tx - this.pointer.cx) * 0.1;
    this.pointer.cy += (this.pointer.ty - this.pointer.cy) * 0.1;

    // Continuous Hero parallax responding smoothly to BOTH scroll DOWN and scroll UP!
    const heroProg = this.smoothHeroProg;
    const rtlSign = this.motion.isRtl() ? -1 : 1;

    const h1 = this.heroHeadingRef()?.nativeElement;
    if (h1) {
      h1.style.transform = `translate3d(0, ${(heroProg * -34).toFixed(1)}px, 0)`;
    }
    const h1End = this.heroHeadingEndRef()?.nativeElement;
    if (h1End) {
      h1End.style.transform = `translate3d(${(heroProg * 18 * rtlSign).toFixed(1)}px, 0, 0)`;
    }
    const manifesto = this.heroManifestoRef()?.nativeElement;
    if (manifesto) {
      manifesto.style.transform = `translate3d(${(heroProg * -22 * rtlSign).toFixed(1)}px, ${(heroProg * -24).toFixed(1)}px, 0)`;
    }
    const intro = this.heroIntroRef()?.nativeElement;
    if (intro) {
      intro.style.transform = `translate3d(0, ${(heroProg * -14).toFixed(1)}px, 0)`;
    }

    const rotY = this.pointer.cx * 6.5;
    const rotX = -this.pointer.cy * 6.5 + heroProg * 11;
    const heroCard = this.heroTiltRef()?.nativeElement;
    if (heroCard) {
      heroCard.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translate3d(0, ${(heroProg * -32).toFixed(1)}px, 0) scale(${(1 - heroProg * 0.04).toFixed(3)})`;
    }
    const p1 = this.heroPrint1Ref()?.nativeElement;
    if (p1) {
      p1.style.transform = `translate3d(${(heroProg * -24).toFixed(1)}px, ${(heroProg * -52).toFixed(1)}px, 28px) rotate(${(-2.4 - heroProg * 7.5).toFixed(2)}deg)`;
    }
    const p2 = this.heroPrint2Ref()?.nativeElement;
    if (p2) {
      p2.style.transform = `translate3d(${(heroProg * 26).toFixed(1)}px, ${(heroProg * 40).toFixed(1)}px, 18px) rotate(${(2.4 + heroProg * 8).toFixed(2)}deg)`;
    }
    const aura = this.heroAuraRef()?.nativeElement;
    if (aura) {
      aura.style.transform = `scale(${(1 + heroProg * 0.35).toFixed(3)}) translate3d(0, ${(heroProg * -20).toFixed(1)}px, 0)`;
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

    const count = w < 640 ? 22 : 42;
    this.motes = Array.from({ length: count }, (_, i) => ({
      x: ((i * 73 + 11) % 97) * (w / 100),
      y: ((i * 41 + 7) % 97) * (h / 100),
      r: 1.5 + (i % 5) * 0.95,
      depth: 0.22 + (i % 5) * 0.22,
      vx: ((i % 3) - 1) * 0.16,
      vy: -0.14 - (i % 4) * 0.06,
      phase: i * 0.72,
      warm: i % 3 === 0,
    }));
  }

  private drawMotes(win: Window, now: number) {
    const canvas = this.motesRef()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const w = Math.max(win.innerWidth, 1);
    const h = Math.max(win.innerHeight, 1);
    ctx.clearRect(0, 0, w, h);

    const streak = clamp(this.scrollVelocity * 0.9, -22, 22);

    for (const m of this.motes) {
      m.x += m.vx + Math.sin(now * 0.0008 + m.phase) * 0.22;
      m.y += m.vy - this.scrollVelocity * m.depth * 0.85;
      if (m.y < -18) m.y = h + 18;
      if (m.y > h + 18) m.y = -18;
      if (m.x < -18) m.x = w + 18;
      if (m.x > w + 18) m.x = -18;

      const twinkle = 0.34 + 0.56 * (0.5 + 0.5 * Math.sin(now * 0.0022 + m.phase));
      const radius = m.r * 3.8;
      const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, radius);
      if (m.warm) {
        grad.addColorStop(0, `rgba(253, 230, 138, ${twinkle})`);
        grad.addColorStop(0.45, `rgba(251, 191, 36, ${twinkle * 0.35})`);
        grad.addColorStop(1, 'rgba(253, 230, 138, 0)');
      } else {
        grad.addColorStop(0, `rgba(224, 231, 255, ${twinkle})`);
        grad.addColorStop(0.45, `rgba(165, 180, 252, ${twinkle * 0.35})`);
        grad.addColorStop(1, 'rgba(165, 180, 252, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, radius, radius + Math.abs(streak * m.depth * 0.65), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

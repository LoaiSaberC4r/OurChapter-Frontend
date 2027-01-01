import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { TranslatePipe, type MessageKey } from '@core/i18n/i18n';

type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

const PHASE_KEYS: Readonly<Record<SkyPhase, MessageKey>> = {
  dawn: 'settings.skyPhaseDawn',
  day: 'settings.skyPhaseDay',
  dusk: 'settings.skyPhaseDusk',
  night: 'settings.skyPhaseNight',
};

@Component({
  selector: 'oc-celestial-timepiece',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      class="observatory"
      [attr.data-phase]="skyPhase()"
      [class.saved-flash]="saveFlash()"
      [attr.aria-label]="'settings.observatoryAria' | t"
    >
      <div class="save-sheen" aria-hidden="true"></div>

      <div class="obs-top">
        <span>{{ 'settings.observatoryKicker' | t }}</span>
        <span class="phase-badge">{{ phaseKey() | t }}</span>
      </div>

      <div class="sky-dome">
        <svg class="sky-svg" viewBox="0 0 320 118" aria-hidden="true">
          <defs>
            <radialGradient id="ocSunGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#fef08a" stop-opacity="0.95" />
              <stop offset="60%" stop-color="#f59e0b" stop-opacity="0.35" />
              <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="ocMoonGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#e0e7ff" stop-opacity="0.95" />
              <stop offset="60%" stop-color="#a5b4fc" stop-opacity="0.35" />
              <stop offset="100%" stop-color="#a5b4fc" stop-opacity="0" />
            </radialGradient>
          </defs>

          <!-- Delicate starry speckles visible especially in dusk/night -->
          <circle cx="48" cy="28" r="1.4" fill="#e0e7ff" class="star-twinkle" />
          <circle cx="96" cy="18" r="1.2" fill="#fde68a" class="star-twinkle" />
          <circle cx="164" cy="14" r="1.5" fill="#e0e7ff" class="star-twinkle" />
          <circle cx="228" cy="22" r="1.2" fill="#c7d2fe" class="star-twinkle" />
          <circle cx="274" cy="34" r="1.4" fill="#fde68a" class="star-twinkle" />

          <!-- Horizon & Celestial Orbital Arc -->
          <line
            x1="22"
            y1="102"
            x2="298"
            y2="102"
            stroke="rgba(224,231,255,0.22)"
            stroke-width="1"
          />
          <path
            d="M 32 102 A 128 84 0 0 1 288 102"
            fill="none"
            stroke="rgba(224,231,255,0.28)"
            stroke-width="1.5"
            stroke-dasharray="4 5"
          />

          <!-- Live Sun or Moon Orb positioned mathematically from selected timezone hour -->
          <circle
            class="celestial-orb"
            [attr.cx]="orbPoint().x"
            [attr.cy]="orbPoint().y"
            r="22"
            [attr.fill]="isNight() ? 'url(#ocMoonGlow)' : 'url(#ocSunGlow)'"
          />
          <circle
            class="celestial-orb"
            [attr.cx]="orbPoint().x"
            [attr.cy]="orbPoint().y"
            r="8.5"
            [attr.fill]="isNight() ? '#e0e7ff' : '#fef08a'"
          />
        </svg>

        <div class="time-readout">
          <div class="clock-line">
            <span class="tick-dot" aria-hidden="true"></span>
            <bdi>{{ formattedTime() }}</bdi>
          </div>
          <span class="date-line"
            ><bdi>{{ formattedDate() }}</bdi></span
          >
          <span class="zone-line"
            ><bdi dir="ltr">{{ safeZone() }}</bdi></span
          >
        </div>
      </div>

      <div class="signature-block">
        <span class="sig-label">{{ 'settings.observatorySignatureLabel' | t }}</span>
        <p class="sig-name">
          <bdi>{{ displayName().trim() || ('settings.observatoryUnnamed' | t) }}</bdi>
        </p>
        <div class="sig-rule" aria-hidden="true"></div>
        @if (email()) {
          <bdi class="sig-email" dir="ltr">{{ email() }}</bdi>
        }
      </div>

      <div class="obs-meta">
        <span>{{ (language() === 'ar' ? 'settings.languageAr' : 'settings.languageEn') | t }}</span>
        <span class="mail-star" [class.lit]="notifyEmail()">
          <span class="mail-dot" aria-hidden="true"></span>
          <span>{{
            (notifyEmail() ? 'settings.observatoryMailOn' : 'settings.observatoryMailOff') | t
          }}</span>
        </span>
      </div>
    </aside>
  `,
  styleUrl: './celestial-timepiece.scss',
})
export class CelestialTimepiece {
  private readonly destroyRef = inject(DestroyRef);

  readonly displayName = input('');
  readonly email = input('');
  readonly language = input<'en' | 'ar'>('ar');
  readonly zone = input('UTC');
  readonly notifyEmail = input(false);
  readonly savedSeq = input(0);

  private readonly now = signal(new Date());
  protected readonly saveFlash = signal(false);
  private lastSavedSeq = 0;
  private flashTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const id = setInterval(() => this.now.set(new Date()), 1000);
    this.destroyRef.onDestroy(() => {
      clearInterval(id);
      if (this.flashTimer) clearTimeout(this.flashTimer);
    });

    effect(() => {
      const seq = this.savedSeq();
      if (seq > 0 && seq !== this.lastSavedSeq) {
        this.lastSavedSeq = seq;
        this.saveFlash.set(false);
        if (this.flashTimer) clearTimeout(this.flashTimer);
        this.flashTimer = setTimeout(() => {
          this.saveFlash.set(true);
          this.flashTimer = setTimeout(() => this.saveFlash.set(false), 920);
        }, 16);
      }
    });
  }

  protected readonly safeZone = computed(() => {
    const candidate = this.zone().trim() || 'UTC';
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date());
      return candidate;
    } catch {
      return 'UTC';
    }
  });

  private readonly localHourMinute = computed(() => {
    const current = this.now();
    const tz = this.safeZone();
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(current);
      const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
      const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
      return {
        hour: Number.isFinite(hour) ? hour % 24 : 12,
        minute: Number.isFinite(minute) ? minute : 0,
      };
    } catch {
      return { hour: 12, minute: 0 };
    }
  });

  protected readonly skyPhase = computed<SkyPhase>(() => {
    const h = this.localHourMinute().hour;
    if (h >= 5 && h < 8) return 'dawn';
    if (h >= 8 && h < 17) return 'day';
    if (h >= 17 && h < 20) return 'dusk';
    return 'night';
  });

  protected readonly isNight = computed(() => this.skyPhase() === 'night');
  protected readonly phaseKey = computed<MessageKey>(() => PHASE_KEYS[this.skyPhase()]);

  protected readonly orbPoint = computed(() => {
    const { hour, minute } = this.localHourMinute();
    const totalHours = hour + minute / 60;
    // Map daytime (5..20) or nighttime (20..5) cleanly across [0..1] along the horizon arc
    const progress =
      totalHours >= 5 && totalHours < 20
        ? (totalHours - 5) / 15
        : (totalHours >= 20 ? totalHours - 20 : totalHours + 4) / 9;
    const clamped = Math.min(0.96, Math.max(0.04, progress));
    const angle = Math.PI * (1 - clamped);
    const x = 160 + 128 * Math.cos(angle);
    const y = 102 - 84 * Math.sin(angle);
    return { x: x.toFixed(1), y: y.toFixed(1) };
  });

  protected readonly formattedTime = computed(() => {
    const current = this.now();
    const tag = this.language() === 'ar' ? 'ar-EG' : 'en-US';
    try {
      return new Intl.DateTimeFormat(tag, {
        timeZone: this.safeZone(),
        hour: '2-digit',
        minute: '2-digit',
      }).format(current);
    } catch {
      return '';
    }
  });

  protected readonly formattedDate = computed(() => {
    const current = this.now();
    const tag = this.language() === 'ar' ? 'ar-EG-u-ca-gregory' : 'en-US';
    try {
      return new Intl.DateTimeFormat(tag, {
        timeZone: this.safeZone(),
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(current);
    } catch {
      return '';
    }
  });
}

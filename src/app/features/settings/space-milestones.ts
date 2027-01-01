import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { LucideSparkles } from '@lucide/angular';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { MotionPreferencesService } from '@shared/motion/motion';
import { Field } from '@shared/forms/fields';
import { LivingText } from '@shared/typography/living-text';
import { AtelierEmblem } from './atelier-emblem';

interface MilestoneStar {
  readonly id: 'since' | 'engagement' | 'wedding' | 'specialDate';
  readonly fieldId: string;
  readonly testId: string;
  readonly labelKey: MessageKey;
  readonly control: FormControl<string>;
  readonly filled: boolean;
  readonly x: string;
  readonly y: string;
}

function arcPoint(t: number): { x: string; y: string } {
  const u = 1 - t;
  const x = u * u * 54 + 2 * u * t * 340 + t * t * 626;
  const y = u * u * 66 + 2 * u * t * 10 + t * t * 66;
  return { x: x.toFixed(1), y: y.toFixed(1) };
}

@Component({
  selector: 'oc-space-milestones',
  imports: [TranslatePipe, Field, LivingText, AtelierEmblem, LucideSparkles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="milestones-atelier" aria-labelledby="space-milestones-heading">
      <div class="section-head">
        <div class="head-cluster">
          <oc-atelier-emblem kind="compass" [accentColor]="accentColor()" />
          <div class="head-copy">
            <oc-living-text
              tag="h2"
              headingId="space-milestones-heading"
              class="milestones-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'settings.spaceMilestonesTitle' | t"
            />
            <oc-living-text
              class="head-sub"
              variant="body"
              reveal="ink"
              [delayMs]="320"
              [durationMs]="1750"
              [text]="'settings.spaceMilestonesSub' | t"
            />
          </div>
        </div>
        @if (daysTogetherBadge(); as badge) {
          <span class="days-badge" data-testid="space-days-together">
            <svg lucideSparkles [size]="14" aria-hidden="true"></svg>
            <span>{{ badge }}</span>
          </span>
        }
      </div>

      <!-- Curved SVG Milestone Constellation Arc coupled to all 4 Date Lanterns -->
      <svg class="milestone-arc" viewBox="0 0 680 86" aria-hidden="true">
        <defs>
          <linearGradient id="ocSpaceArc" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#818cf8" stop-opacity="0.45" />
            <stop offset="50%" stop-color="#fde68a" stop-opacity="0.98" />
            <stop offset="100%" stop-color="#a78bfa" stop-opacity="0.45" />
          </linearGradient>
        </defs>
        <path
          d="M 54 66 Q 340 10 626 66"
          fill="none"
          stroke="rgba(199,210,254,0.22)"
          stroke-width="2"
          stroke-dasharray="4 6"
        />
        <path
          class="arc-glow"
          d="M 54 66 Q 340 10 626 66"
          fill="none"
          stroke="url(#ocSpaceArc)"
          stroke-width="2.4"
          stroke-linecap="round"
        />
        @if (!motion.reduced()) {
          <circle class="arc-spark" r="3.8" fill="#fffbeb">
            <animateMotion dur="7s" repeatCount="indefinite" path="M 54 66 Q 340 10 626 66" />
          </circle>
        }
        @for (star of stars(); track star.id) {
          @if (star.filled || focusedId() === star.id) {
            <circle
              class="star-aura"
              [class.is-focused]="focusedId() === star.id"
              [attr.cx]="star.x"
              [attr.cy]="star.y"
              [attr.r]="focusedId() === star.id ? 15 : 10"
              [attr.fill]="
                focusedId() === star.id ? 'rgba(253,230,138,0.36)' : 'rgba(253,230,138,0.2)'
              "
            />
          }
          <circle
            class="star-dot"
            [attr.cx]="star.x"
            [attr.cy]="star.y"
            [attr.r]="focusedId() === star.id ? 6.5 : star.filled ? 5.2 : 3.8"
            [attr.fill]="star.filled || focusedId() === star.id ? '#fde68a' : '#818cf8'"
          />
        }
      </svg>

      <!-- 4 Illuminated Date Lantern Cards -->
      <div class="lanterns-grid">
        @for (star of stars(); track star.id) {
          <div
            class="date-lantern"
            [class.is-lit]="star.filled"
            [class.is-focused]="focusedId() === star.id"
            (mouseenter)="focusedId.set(star.id)"
            (mouseleave)="focusedId.set('')"
            (focusin)="focusedId.set(star.id)"
            (focusout)="focusedId.set('')"
          >
            <span class="lantern-pip" aria-hidden="true"></span>
            <oc-field
              [id]="star.fieldId"
              type="date"
              [testId]="star.testId"
              [label]="star.labelKey | t"
              [control]="star.control"
              [error]="dateError(star.control)"
            />
            @if (star.filled) {
              <button
                type="button"
                class="clear-lantern"
                (click)="star.control.setValue(''); star.control.markAsDirty()"
              >
                {{ 'onboarding.clearDate' | t }}
              </button>
            }
          </div>
        }
      </div>
    </section>
  `,
  styleUrl: './space-milestones.scss',
})
export class SpaceMilestonesComponent {
  private readonly i18n = inject(I18n);
  protected readonly motion = inject(MotionPreferencesService);

  readonly since = input.required<FormControl<string>>();
  readonly engagement = input.required<FormControl<string>>();
  readonly wedding = input.required<FormControl<string>>();
  readonly specialDate = input.required<FormControl<string>>();
  readonly formTick = input(0);
  readonly accentColor = input('#4338ca');

  protected readonly focusedId = signal('');

  protected readonly stars = computed<readonly MilestoneStar[]>(() => {
    this.formTick();
    const rtl = this.motion.isRtl();
    const defs: readonly {
      id: MilestoneStar['id'];
      fieldId: string;
      testId: string;
      labelKey: MessageKey;
      control: FormControl<string>;
    }[] = [
      {
        id: 'since',
        fieldId: 'space-since',
        testId: 'space-since',
        labelKey: 'onboarding.sinceLabel',
        control: this.since(),
      },
      {
        id: 'engagement',
        fieldId: 'space-engagement',
        testId: 'space-engagement',
        labelKey: 'onboarding.engagementLabel',
        control: this.engagement(),
      },
      {
        id: 'wedding',
        fieldId: 'space-wedding',
        testId: 'space-wedding',
        labelKey: 'onboarding.weddingLabel',
        control: this.wedding(),
      },
      {
        id: 'specialDate',
        fieldId: 'space-special',
        testId: 'space-special',
        labelKey: 'onboarding.specialDateLabel',
        control: this.specialDate(),
      },
    ];
    return defs.map((item, idx) => {
      const t = idx / (defs.length - 1);
      const pt = arcPoint(rtl ? 1 - t : t);
      return {
        ...item,
        filled: !!item.control.value.trim(),
        x: pt.x,
        y: pt.y,
      };
    });
  });

  protected readonly daysTogetherBadge = computed(() => {
    this.formTick();
    const raw = this.since().value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '';
    const startMs = Date.parse(`${raw}T00:00:00Z`);
    if (!Number.isFinite(startMs)) return '';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: this.i18n.zone(),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const todayMs = Date.parse(`${part('year')}-${part('month')}-${part('day')}T00:00:00Z`);
    if (!Number.isFinite(todayMs) || todayMs < startMs) return '';
    const days = Math.round((todayMs - startMs) / 86_400_000);
    return this.i18n.t('settings.spaceDaysTogether', { count: days });
  });

  protected dateError(control: FormControl<string>): string {
    if (!control.touched && !control.dirty) return '';
    return control.hasError('civilDate') ? this.i18n.t('onboarding.validationDateInvalid') : '';
  }
}

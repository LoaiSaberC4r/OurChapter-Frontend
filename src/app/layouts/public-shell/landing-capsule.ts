import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { LandingArtwork } from './landing-artwork';

interface CapsuleOccasion {
  readonly id: number;
  readonly titleKey: MessageKey;
  readonly dateKey: MessageKey;
  readonly draftKey: MessageKey;
  readonly sealedKey: MessageKey;
}

const OCCASIONS = [
  {
    id: 0,
    titleKey: 'common.landingCapsuleOpt0Title',
    dateKey: 'common.landingCapsuleOpt0Date',
    draftKey: 'common.landingCapsuleOpt0Draft',
    sealedKey: 'common.landingCapsuleOpt0Sealed',
  },
  {
    id: 1,
    titleKey: 'common.landingCapsuleOpt1Title',
    dateKey: 'common.landingCapsuleOpt1Date',
    draftKey: 'common.landingCapsuleOpt1Draft',
    sealedKey: 'common.landingCapsuleOpt1Sealed',
  },
  {
    id: 2,
    titleKey: 'common.landingCapsuleOpt2Title',
    dateKey: 'common.landingCapsuleOpt2Date',
    draftKey: 'common.landingCapsuleOpt2Draft',
    sealedKey: 'common.landingCapsuleOpt2Sealed',
  },
] as const satisfies readonly CapsuleOccasion[];

const FIRST_OCCASION: CapsuleOccasion = OCCASIONS[0];

@Component({
  selector: 'oc-landing-capsule',
  imports: [TranslatePipe, LandingArtwork],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cap-inner">
      <div class="cap-grid">
        <div class="cap-copy">
          <p class="cap-eyebrow">{{ 'common.landingCapsuleEyebrow' | t }}</p>
          <h2 id="capsule-heading">{{ 'common.landingCapsuleTitle' | t }}</h2>
          <p class="cap-subtitle">{{ 'common.landingCapsuleSubtitle' | t }}</p>

          <div class="cap-picker">
            <p class="cap-pick-label">{{ 'common.landingCapsulePickLabel' | t }}</p>
            <div
              class="cap-options"
              role="group"
              [attr.aria-label]="'common.landingCapsuleGroupLabel' | t"
            >
              @for (opt of occasions; track opt.id) {
                <button
                  type="button"
                  class="cap-opt-btn"
                  [class.is-active]="selectedIndex() === opt.id"
                  [attr.aria-pressed]="selectedIndex() === opt.id"
                  [attr.data-testid]="'landing-capsule-opt-' + opt.id"
                  (click)="pick(opt.id)"
                >
                  {{ opt.titleKey | t }}
                </button>
              }
            </div>
          </div>

          <div class="cap-actions">
            @if (!sealed()) {
              <button
                type="button"
                class="cap-seal-btn"
                data-testid="landing-capsule-seal"
                (click)="seal()"
              >
                {{ 'common.landingCapsuleSealBtn' | t }}
              </button>
            } @else {
              <button
                type="button"
                class="cap-reset-btn"
                data-testid="landing-capsule-reset"
                (click)="reset()"
              >
                {{ 'common.landingCapsuleResetBtn' | t }}
              </button>
            }
          </div>
        </div>

        <div
          class="cap-envelope"
          [class.is-sealed]="sealed()"
          [style.transform]="envelopeTransform()"
        >
          <div class="cap-flap" aria-hidden="true"></div>

          <div class="cap-env-top">
            <span class="cap-status-pill" role="status" aria-live="polite">
              {{
                (sealed() ? 'common.landingCapsuleSealedState' : 'common.landingCapsuleDraftState')
                  | t
              }}
            </span>
            <span class="cap-date" dir="ltr">{{ current().dateKey | t }}</span>
          </div>

          <div class="cap-env-center">
            <div class="cap-seal-wrap" aria-hidden="true">
              <div
                class="cap-halo"
                [style.transform]="haloTransform()"
                [style.opacity]="haloOpacity()"
              ></div>
              <div class="cap-wax">
                <oc-landing-artwork kind="wax-heart" />
              </div>
            </div>
            <h3>{{ current().titleKey | t }}</h3>
            <p class="cap-whisper">
              {{ (sealed() ? current().sealedKey : current().draftKey) | t }}
            </p>
          </div>

          <p class="cap-env-note">
            {{
              (sealed() ? 'common.landingCapsuleSealedNote' : 'common.landingCapsuleDraftNote') | t
            }}
          </p>
        </div>
      </div>
    </div>
  `,
  styleUrl: './landing-capsule.scss',
})
export class LandingCapsuleSection {
  readonly scrollProgress = input(0.5);
  readonly reduced = input(false);

  protected readonly occasions = OCCASIONS;
  protected readonly selectedIndex = signal(0);
  protected readonly sealed = signal(false);

  protected readonly current = computed<CapsuleOccasion>(
    () => OCCASIONS[this.selectedIndex()] ?? FIRST_OCCASION,
  );

  protected readonly envelopeTransform = computed(() => {
    if (this.reduced()) return 'none';
    const shift = (0.5 - this.scrollProgress()) * 24;
    return `translate3d(0, ${shift.toFixed(1)}px, 0)`;
  });

  protected readonly haloTransform = computed(() => {
    if (this.reduced()) return 'scale(1)';
    const proximity = Math.max(0, 1 - Math.abs(this.scrollProgress() - 0.5) * 2);
    const scale = 0.84 + proximity * 0.36;
    return `scale(${scale.toFixed(3)})`;
  });

  protected readonly haloOpacity = computed(() => {
    if (this.reduced()) return 0.7;
    const proximity = Math.max(0, 1 - Math.abs(this.scrollProgress() - 0.5) * 2);
    return +(0.35 + proximity * 0.65).toFixed(2);
  });

  protected pick(index: number) {
    this.selectedIndex.set(index);
    this.sealed.set(false);
  }

  protected seal() {
    this.sealed.set(true);
  }

  protected reset() {
    this.sealed.set(false);
  }
}
